-- 16. ASSESSMENT ENGINE STORED PROCEDURES (Phase 4 / Server-Authoritative Lifecycle)
-- ----------------------------------------------------------------------------

-- 16.1 Start or resume an active in-progress assessment attempt
CREATE OR REPLACE FUNCTION public.start_assessment_attempt(
    p_assessment_version_id UUID,
    p_profile_id UUID,
    p_institution_id UUID DEFAULT NULL,
    p_batch_id UUID DEFAULT NULL
)
RETURNS public.assessment_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing public.assessment_attempts;
    v_duration_seconds INTEGER;
    v_next_attempt_num INTEGER;
    v_started_at TIMESTAMPTZ := timezone('utc', now());
    v_created public.assessment_attempts;
BEGIN
    SELECT *
    INTO v_existing
    FROM public.assessment_attempts
    WHERE profile_id = p_profile_id
      AND assessment_version_id = p_assessment_version_id
      AND status = 'IN_PROGRESS'
      AND deadline_at > v_started_at
    LIMIT 1;

    IF FOUND THEN
        RETURN v_existing;
    END IF;

    SELECT duration_seconds
    INTO v_duration_seconds
    FROM public.assessment_versions
    WHERE id = p_assessment_version_id;

    IF v_duration_seconds IS NULL THEN
        RAISE EXCEPTION 'Assessment version % not found', p_assessment_version_id;
    END IF;

    SELECT COALESCE(MAX(attempt_number), 0) + 1
    INTO v_next_attempt_num
    FROM public.assessment_attempts
    WHERE profile_id = p_profile_id
      AND assessment_version_id = p_assessment_version_id;

    INSERT INTO public.assessment_attempts (
        assessment_version_id,
        profile_id,
        institution_id,
        batch_id,
        attempt_number,
        status,
        started_at,
        deadline_at
    )
    VALUES (
        p_assessment_version_id,
        p_profile_id,
        p_institution_id,
        p_batch_id,
        v_next_attempt_num,
        'IN_PROGRESS',
        v_started_at,
        v_started_at + make_interval(secs => v_duration_seconds)
    )
    RETURNING * INTO v_created;

    INSERT INTO public.attempt_events (attempt_id, event_type, metadata)
    VALUES (
        v_created.id,
        'STARTED',
        jsonb_build_object('attempt_number', v_next_attempt_num)
    );

    RETURN v_created;
END;
$$;

-- 16.2 Idempotent autosave with strict deadline_at + 30s server boundary
CREATE OR REPLACE FUNCTION public.autosave_attempt_answer(
    p_attempt_id UUID,
    p_assessment_question_id UUID,
    p_question_version_id UUID,
    p_selected_option_id UUID DEFAULT NULL,
    p_selected_response_json JSONB DEFAULT NULL,
    p_answer_status answer_status DEFAULT 'ANSWERED'
)
RETURNS public.attempt_answers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_attempt public.assessment_attempts;
    v_now TIMESTAMPTZ := timezone('utc', now());
    v_saved public.attempt_answers;
BEGIN
    SELECT *
    INTO v_attempt
    FROM public.assessment_attempts
    WHERE id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Attempt % not found', p_attempt_id;
    END IF;

    IF v_attempt.status <> 'IN_PROGRESS' THEN
        RAISE EXCEPTION 'Cannot modify answers after submission for attempt %', p_attempt_id;
    END IF;

    IF v_now > (v_attempt.deadline_at + interval '30 seconds') THEN
        RAISE EXCEPTION 'Server submission deadline exceeded for attempt %', p_attempt_id;
    END IF;

    INSERT INTO public.attempt_answers (
        attempt_id,
        assessment_question_id,
        question_version_id,
        selected_option_id,
        selected_response_json,
        answer_status,
        saved_at
    )
    VALUES (
        p_attempt_id,
        p_assessment_question_id,
        p_question_version_id,
        p_selected_option_id,
        p_selected_response_json,
        p_answer_status,
        v_now
    )
    ON CONFLICT (attempt_id, assessment_question_id)
    DO UPDATE SET
        selected_option_id = EXCLUDED.selected_option_id,
        selected_response_json = EXCLUDED.selected_response_json,
        answer_status = EXCLUDED.answer_status,
        saved_at = v_now
    RETURNING * INTO v_saved;

    INSERT INTO public.attempt_events (attempt_id, event_type, metadata)
    VALUES (
        p_attempt_id,
        'ANSWER_SAVED',
        jsonb_build_object('question_version_id', p_question_version_id, 'status', p_answer_status)
    );

    RETURN v_saved;
END;
$$;

-- 16.3 Transactional & idempotent score finalization
CREATE OR REPLACE FUNCTION public.calculate_and_finalize_score(
    p_attempt_id UUID,
    p_scoring_policy_id UUID,
    p_raw_score NUMERIC,
    p_maximum_raw_score NUMERIC,
    p_correct_count INTEGER,
    p_incorrect_count INTEGER,
    p_unanswered_count INTEGER,
    p_section_breakdown JSONB DEFAULT '{}'::jsonb,
    p_final_status attempt_status DEFAULT 'EVALUATED'
)
RETURNS public.score_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_attempt public.assessment_attempts;
    v_existing_score public.score_results;
    v_pct NUMERIC(5,2);
    v_now TIMESTAMPTZ := timezone('utc', now());
    v_inserted public.score_results;
BEGIN
    SELECT *
    INTO v_attempt
    FROM public.assessment_attempts
    WHERE id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Attempt % not found', p_attempt_id;
    END IF;

    SELECT *
    INTO v_existing_score
    FROM public.score_results
    WHERE attempt_id = p_attempt_id;

    IF FOUND THEN
        RETURN v_existing_score;
    END IF;

    v_pct := CASE
        WHEN p_maximum_raw_score > 0
            THEN ROUND((p_raw_score / p_maximum_raw_score) * 100.0, 2)
        ELSE 0.00
    END;

    INSERT INTO public.score_results (
        attempt_id,
        scoring_policy_id,
        raw_score,
        maximum_raw_score,
        percentage_of_maximum,
        correct_count,
        incorrect_count,
        unanswered_count,
        section_breakdown_json,
        finalized_at
    )
    VALUES (
        p_attempt_id,
        p_scoring_policy_id,
        p_raw_score,
        p_maximum_raw_score,
        v_pct,
        p_correct_count,
        p_incorrect_count,
        p_unanswered_count,
        p_section_breakdown,
        v_now
    )
    ON CONFLICT (attempt_id) DO NOTHING
    RETURNING * INTO v_inserted;

    IF v_inserted.id IS NULL THEN
        SELECT * INTO v_inserted FROM public.score_results WHERE attempt_id = p_attempt_id;
    END IF;

    UPDATE public.assessment_attempts
    SET
        status = p_final_status,
        submitted_at = COALESCE(submitted_at, v_now),
        finalized_at = v_now,
        updated_at = v_now
    WHERE id = p_attempt_id;

    INSERT INTO public.attempt_events (attempt_id, event_type, metadata)
    VALUES (
        p_attempt_id,
        'SUBMITTED',
        jsonb_build_object('raw_score', p_raw_score, 'status', p_final_status)
    );

    RETURN v_inserted;
END;
$$;
