-- 15. ANALYTICS & REVISION INTELLIGENCE VIEWS (Phase 3 / Track Isolation Enforced)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.view_student_performance_analytics AS
SELECT
    aa.profile_id,
    et.code AS exam_track_code,
    ev.exam_year,
    a.id AS assessment_id,
    a.title AS assessment_title,
    a.assessment_type,
    aa.id AS attempt_id,
    aa.submitted_at,
    sr.raw_score,
    sr.maximum_raw_score,
    sr.percentage_of_maximum,
    sr.correct_count,
    sr.incorrect_count,
    sr.unanswered_count,
    CASE
        WHEN (sr.correct_count + sr.incorrect_count) > 0
            THEN ROUND((sr.correct_count::numeric / (sr.correct_count + sr.incorrect_count)) * 100, 1)
        ELSE 0.0
    END AS accuracy_percentage,
    sr.section_breakdown_json
FROM public.assessment_attempts aa
JOIN public.assessment_versions av ON av.id = aa.assessment_version_id
JOIN public.assessments a ON a.id = av.assessment_id
JOIN public.exam_versions ev ON ev.id = a.exam_version_id
JOIN public.exam_tracks et ON et.id = ev.exam_track_id
JOIN public.score_results sr ON sr.attempt_id = aa.id
WHERE aa.status IN ('EVALUATED', 'TIMED_OUT', 'REGRADED');

CREATE OR REPLACE VIEW public.view_student_section_mastery AS
SELECT
    aa.profile_id,
    et.code AS exam_track_code,
    es.code AS section_code,
    es.name AS section_label,
    COUNT(ans.id) AS total_questions,
    COUNT(ans.id) FILTER (WHERE ans.answer_status = 'ANSWERED') AS questions_attempted,
    COUNT(ans.id) FILTER (WHERE ans.evaluated_is_correct IS TRUE) AS correct_count,
    COUNT(ans.id) FILTER (WHERE ans.evaluated_is_correct IS FALSE AND ans.answer_status = 'ANSWERED') AS incorrect_count,
    COUNT(ans.id) FILTER (WHERE ans.answer_status = 'UNANSWERED') AS unanswered_count,
    COALESCE(SUM(ans.marks_awarded), 0) AS raw_score
FROM public.attempt_answers ans
JOIN public.assessment_attempts aa ON aa.id = ans.attempt_id
JOIN public.assessment_versions av ON av.id = aa.assessment_version_id
JOIN public.assessments a ON a.id = av.assessment_id
JOIN public.exam_versions ev ON ev.id = a.exam_version_id
JOIN public.exam_tracks et ON et.id = ev.exam_track_id
JOIN public.question_versions qv ON qv.id = ans.question_version_id
LEFT JOIN public.exam_sections es ON es.id = qv.section_id
WHERE aa.status IN ('EVALUATED', 'TIMED_OUT', 'REGRADED')
GROUP BY aa.profile_id, et.code, es.code, es.name;

CREATE OR REPLACE VIEW public.view_revision_recommendations AS
SELECT
    profile_id,
    exam_track_code,
    section_code,
    section_label,
    questions_attempted,
    correct_count,
    incorrect_count,
    unanswered_count,
    CASE
        WHEN questions_attempted > 0
            THEN ROUND((correct_count::numeric / questions_attempted) * 100, 1)
        ELSE 0.0
    END AS accuracy_percentage,
    CASE
        WHEN (questions_attempted > 0 AND (correct_count::numeric / questions_attempted) < 0.5)
            OR incorrect_count >= 2 THEN 'HIGH'
        WHEN questions_attempted > 0 AND (correct_count::numeric / questions_attempted) < 0.75
            THEN 'MEDIUM'
        ELSE 'LOW'
    END AS revision_priority
FROM public.view_student_section_mastery;
