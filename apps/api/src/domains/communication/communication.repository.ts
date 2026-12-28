import crypto from "crypto";
import type {
  AnnouncementDto,
  CalendarEventDto,
  CommunityPostDto,
  CommunityPostStatus,
  CommunityReplyDto,
  CreateAnnouncementInput,
  CreateCalendarEventInput,
  CreateCommunityPostInput,
  CreateCommunityReplyInput,
  CreatePollInput,
  PollDto,
} from "@MedPrep/api-contracts";

export interface CommunicationRepository {
  listAnnouncements(): Promise<AnnouncementDto[]>;
  getAnnouncementById(id: string): Promise<AnnouncementDto | null>;
  createAnnouncement(
    author: { id: string; name: string; role: string },
    input: CreateAnnouncementInput,
  ): Promise<AnnouncementDto>;
  deleteAnnouncement(id: string): Promise<boolean>;

  listCommunityPosts(): Promise<CommunityPostDto[]>;
  getCommunityPostById(id: string): Promise<CommunityPostDto | null>;
  createCommunityPost(
    author: { id: string; name: string; role: string },
    input: CreateCommunityPostInput,
  ): Promise<CommunityPostDto>;
  addCommunityReply(
    postId: string,
    author: { id: string; name: string; role: string },
    input: CreateCommunityReplyInput,
  ): Promise<CommunityReplyDto>;
  updateCommunityPostStatus(postId: string, status: CommunityPostStatus): Promise<CommunityPostDto>;
  deleteCommunityPost(id: string): Promise<boolean>;
  deleteCommunityReply(postId: string, replyId: string): Promise<boolean>;

  listPolls(userId: string): Promise<PollDto[]>;
  getPollById(id: string): Promise<PollDto | null>;
  createPoll(author: { id: string; name: string }, input: CreatePollInput): Promise<PollDto>;
  votePoll(pollId: string, userId: string, optionId: string): Promise<PollDto>;
  deletePoll(id: string): Promise<boolean>;

  listCalendarEvents(): Promise<CalendarEventDto[]>;
  getCalendarEventById(id: string): Promise<CalendarEventDto | null>;
  createCalendarEvent(
    author: { id: string; name: string },
    input: CreateCalendarEventInput,
  ): Promise<CalendarEventDto>;
  deleteCalendarEvent(id: string): Promise<boolean>;
}

export class InMemoryCommunicationRepository implements CommunicationRepository {
  private announcements = new Map<string, AnnouncementDto>();
  private posts = new Map<string, CommunityPostDto>();
  private calendarEvents = new Map<string, CalendarEventDto>();
  private polls = new Map<
    string,
    {
      poll: Omit<PollDto, "totalVotes" | "votedOptionId">;
      votesByUser: Map<string, string>;
    }
  >();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();

    const annNeet: AnnouncementDto = {
      id: "ann-neet-schedule-2026",
      title: "NEET-UG 2026 Full-Syllabus Test Window Open",
      body: "New NTA/NMC 2026 Physics, Chemistry, and Biology mock drills and NCERT revision notes are now active under Assessments and Resources. Reach out in the Community Administration Desk for batch enrollment or scheduling questions.",
      examTrack: "NEET_UG",
      priority: "HIGH",
      createdById: "usr-demo-admin",
      createdByName: "Platform & Academic Admin",
      createdByRole: "PLATFORM_ADMIN",
      createdAt: now,
    };

    const annImat: AnnouncementDto = {
      id: "ann-imat-mur-2026",
      title: "IMAT 2026/27 MUR Decree 1005 Mock Series Updated",
      body: "5-option IMAT practice sets (+1.5 / -0.4 scoring) across Reading & Knowledge, Logical Reasoning, Biology, Chemistry, and Physics & Math are ready. Contact Administration below for EU university guidance or cohort queries.",
      examTrack: "IMAT",
      priority: "NORMAL",
      createdById: "usr-demo-faculty",
      createdByName: "Dr. Ananya Sharma (Faculty)",
      createdByRole: "FACULTY",
      createdAt: now,
    };

    this.announcements.set(annNeet.id, annNeet);
    this.announcements.set(annImat.id, annImat);

    const welcomeThread: CommunityPostDto = {
      id: "post-admin-helpdesk-01",
      authorId: "usr-demo-admin",
      authorName: "Platform & Academic Admin",
      authorRole: "PLATFORM_ADMIN",
      category: "ADMINISTRATION",
      examTrack: "ALL",
      title: "Administration Help Desk — Batch Requests, Exam Rules & Support",
      body: "Use this Community & Administration Desk to ask faculty or academic administration about syllabus updates, batch transfers, mock exam schedules, or resource access. Our team responds directly inside your thread.",
      status: "OPEN",
      replies: [],
      createdAt: now,
    };

    this.posts.set(welcomeThread.id, welcomeThread);

    const neetMockEvent: CalendarEventDto = {
      id: "cal-neet-mock-2026",
      title: "NEET-UG 2026 Full-Syllabus Simulation Window",
      description:
        "Scheduled 180-minute timed simulation (+4 / -1 NCERT pattern) across Physics, Chemistry & Biology.",
      eventType: "EXAM",
      examTrack: "NEET_UG",
      startsAt: "2026-12-20T09:00:00.000Z",
      endsAt: "2026-12-20T12:00:00.000Z",
      createdById: "usr-demo-admin",
      createdByName: "Platform & Academic Admin",
      createdAt: now,
    };

    const imatDoubtEvent: CalendarEventDto = {
      id: "cal-imat-doubt-2026",
      title: "IMAT 2026/27 Logical Reasoning & Bio Doubt Clinic",
      description: "Faculty live Q&A on 5-option MUR Decree 1005 deductive reasoning strategies.",
      eventType: "DOUBT_SESSION",
      examTrack: "IMAT",
      startsAt: "2026-12-22T14:00:00.000Z",
      endsAt: "2026-12-22T15:30:00.000Z",
      createdById: "usr-demo-faculty",
      createdByName: "Dr. Ananya Sharma (Faculty)",
      createdAt: now,
    };

    this.calendarEvents.set(neetMockEvent.id, neetMockEvent);
    this.calendarEvents.set(imatDoubtEvent.id, imatDoubtEvent);

    const seedPollId = "poll-mock-window-01";
    this.polls.set(seedPollId, {
      poll: {
        id: seedPollId,
        question: "Preferred Full-Length Sunday Mock Slot for This Week?",
        examTrack: "ALL",
        options: [
          { id: "opt-morning", label: "09:00 AM IST / CET Morning Slot", voteCount: 18 },
          { id: "opt-afternoon", label: "02:00 PM IST Exam Window", voteCount: 24 },
          { id: "opt-evening", label: "06:30 PM Flexible Timed Slot", voteCount: 11 },
        ],
        createdById: "usr-demo-admin",
        createdByName: "Platform & Academic Admin",
        createdAt: now,
      },
      votesByUser: new Map<string, string>(),
    });
  }

  async listAnnouncements(): Promise<AnnouncementDto[]> {
    return Array.from(this.announcements.values()).reverse();
  }

  async getAnnouncementById(id: string): Promise<AnnouncementDto | null> {
    return this.announcements.get(id) || null;
  }

  async createAnnouncement(
    author: { id: string; name: string; role: string },
    input: CreateAnnouncementInput,
  ): Promise<AnnouncementDto> {
    const item: AnnouncementDto = {
      id: `ann-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title,
      body: input.body,
      examTrack: input.examTrack,
      priority: input.priority,
      createdById: author.id,
      createdByName: author.name,
      createdByRole: author.role,
      createdAt: new Date().toISOString(),
    };
    this.announcements.set(item.id, item);
    return item;
  }

  async deleteAnnouncement(id: string): Promise<boolean> {
    return this.announcements.delete(id);
  }

  async listCommunityPosts(): Promise<CommunityPostDto[]> {
    return Array.from(this.posts.values()).reverse();
  }

  async getCommunityPostById(id: string): Promise<CommunityPostDto | null> {
    return this.posts.get(id) || null;
  }

  async createCommunityPost(
    author: { id: string; name: string; role: string },
    input: CreateCommunityPostInput,
  ): Promise<CommunityPostDto> {
    const post: CommunityPostDto = {
      id: `post-${crypto.randomUUID().slice(0, 8)}`,
      authorId: author.id,
      authorName: author.name,
      authorRole: author.role,
      category: input.category,
      examTrack: input.examTrack,
      title: input.title,
      body: input.body,
      status: "OPEN",
      replies: [],
      createdAt: new Date().toISOString(),
    };
    this.posts.set(post.id, post);
    return post;
  }

  async addCommunityReply(
    postId: string,
    author: { id: string; name: string; role: string },
    input: CreateCommunityReplyInput,
  ): Promise<CommunityReplyDto> {
    const post = this.posts.get(postId);
    if (!post) {
      throw new Error(`Community thread not found: ${postId}`);
    }
    const reply: CommunityReplyDto = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      postId,
      authorId: author.id,
      authorName: author.name,
      authorRole: author.role,
      body: input.body,
      createdAt: new Date().toISOString(),
    };
    post.replies.push(reply);
    return reply;
  }

  async updateCommunityPostStatus(
    postId: string,
    status: CommunityPostStatus,
  ): Promise<CommunityPostDto> {
    const post = this.posts.get(postId);
    if (!post) {
      throw new Error(`Community thread not found: ${postId}`);
    }
    post.status = status;
    return post;
  }

  async deleteCommunityPost(id: string): Promise<boolean> {
    return this.posts.delete(id);
  }

  async deleteCommunityReply(postId: string, replyId: string): Promise<boolean> {
    const post = this.posts.get(postId);
    if (!post) return false;
    const prevLength = post.replies.length;
    post.replies = post.replies.filter((reply) => reply.id !== replyId);
    return post.replies.length < prevLength;
  }

  private toPollDto(
    record: {
      poll: Omit<PollDto, "totalVotes" | "votedOptionId">;
      votesByUser: Map<string, string>;
    },
    userId: string,
  ): PollDto {
    const totalVotes = record.poll.options.reduce((sum, opt) => sum + opt.voteCount, 0);
    return {
      ...record.poll,
      options: record.poll.options.map((opt) => ({ ...opt })),
      totalVotes,
      votedOptionId: record.votesByUser.get(userId) ?? null,
    };
  }

  async listPolls(userId: string): Promise<PollDto[]> {
    return Array.from(this.polls.values())
      .map((record) => this.toPollDto(record, userId))
      .reverse();
  }

  async getPollById(id: string): Promise<PollDto | null> {
    const record = this.polls.get(id);
    return record ? this.toPollDto(record, "") : null;
  }

  async createPoll(author: { id: string; name: string }, input: CreatePollInput): Promise<PollDto> {
    const id = `poll-${crypto.randomUUID().slice(0, 8)}`;
    const record = {
      poll: {
        id,
        question: input.question,
        examTrack: input.examTrack,
        options: input.options.map((label, idx) => ({
          id: `opt-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
          label,
          voteCount: 0,
        })),
        createdById: author.id,
        createdByName: author.name,
        createdAt: new Date().toISOString(),
      },
      votesByUser: new Map<string, string>(),
    };
    this.polls.set(id, record);
    return this.toPollDto(record, author.id);
  }

  async votePoll(pollId: string, userId: string, optionId: string): Promise<PollDto> {
    const record = this.polls.get(pollId);
    if (!record) {
      throw new Error(`Poll not found: ${pollId}`);
    }
    const targetOption = record.poll.options.find((opt) => opt.id === optionId);
    if (!targetOption) {
      throw new Error(`Poll option not found: ${optionId}`);
    }
    const prevOptionId = record.votesByUser.get(userId);
    if (prevOptionId && prevOptionId !== optionId) {
      const prevOpt = record.poll.options.find((opt) => opt.id === prevOptionId);
      if (prevOpt && prevOpt.voteCount > 0) prevOpt.voteCount -= 1;
      targetOption.voteCount += 1;
      record.votesByUser.set(userId, optionId);
    } else if (!prevOptionId) {
      targetOption.voteCount += 1;
      record.votesByUser.set(userId, optionId);
    }
    return this.toPollDto(record, userId);
  }

  async deletePoll(id: string): Promise<boolean> {
    return this.polls.delete(id);
  }

  async listCalendarEvents(): Promise<CalendarEventDto[]> {
    return Array.from(this.calendarEvents.values()).sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  }

  async getCalendarEventById(id: string): Promise<CalendarEventDto | null> {
    return this.calendarEvents.get(id) || null;
  }

  async createCalendarEvent(
    author: { id: string; name: string },
    input: CreateCalendarEventInput,
  ): Promise<CalendarEventDto> {
    const evt: CalendarEventDto = {
      id: `cal-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title,
      description: input.description ?? null,
      eventType: input.eventType,
      examTrack: input.examTrack,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      createdById: author.id,
      createdByName: author.name,
      createdAt: new Date().toISOString(),
    };
    this.calendarEvents.set(evt.id, evt);
    return evt;
  }

  async deleteCalendarEvent(id: string): Promise<boolean> {
    return this.calendarEvents.delete(id);
  }
}

let sharedCommunicationRepo: InMemoryCommunicationRepository | null = null;

export function getCommunicationRepository(): CommunicationRepository {
  if (!sharedCommunicationRepo) {
    sharedCommunicationRepo = new InMemoryCommunicationRepository();
  }
  return sharedCommunicationRepo;
}
