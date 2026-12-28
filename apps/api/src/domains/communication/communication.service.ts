import type {
  AnnouncementDto,
  CalendarEventDto,
  CommunicationTrackScope,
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
import { AuthenticatedUser } from "../../middleware/authenticate";
import { CommunicationRepository, getCommunicationRepository } from "./communication.repository";

export class CommunicationForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommunicationForbiddenError";
  }
}

export class CommunicationNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommunicationNotFoundError";
  }
}

export class CommunicationService {
  constructor(
    private readonly repository: CommunicationRepository = getCommunicationRepository(),
  ) {}

  private resolveDisplayName(user: AuthenticatedUser): string {
    if (user.email) return user.email;
    if (user.role === "PLATFORM_ADMIN" || user.role === "INSTITUTE_ADMIN") return "Administration";
    if (user.role === "FACULTY") return "Faculty Member";
    return "Student";
  }

  private assertAdmin(user: AuthenticatedUser): void {
    const allowed = ["INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowed.includes(user.role)) {
      throw new CommunicationForbiddenError(
        "Only administrators can delete announcements or moderate community posts.",
      );
    }
  }

  private assertPrivileged(user: AuthenticatedUser): void {
    const allowed = ["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowed.includes(user.role)) {
      throw new CommunicationForbiddenError(
        "Only faculty and administrators can manage announcements or resolve community threads.",
      );
    }
  }

  async listAnnouncements(examTrack?: CommunicationTrackScope): Promise<AnnouncementDto[]> {
    const all = await this.repository.listAnnouncements();
    if (!examTrack || examTrack === "ALL") return all;
    return all.filter((a) => a.examTrack === "ALL" || a.examTrack === examTrack);
  }

  async createAnnouncement(
    user: AuthenticatedUser,
    input: CreateAnnouncementInput,
  ): Promise<AnnouncementDto> {
    this.assertPrivileged(user);
    return this.repository.createAnnouncement(
      { id: user.id, name: this.resolveDisplayName(user), role: user.role },
      input,
    );
  }

  async deleteAnnouncement(user: AuthenticatedUser, id: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const existing = await this.repository.getAnnouncementById(id);
    if (!existing) {
      throw new CommunicationNotFoundError(`Announcement not found: ${id}`);
    }
    await this.repository.deleteAnnouncement(id);
    return { deleted: true };
  }

  async listCommunityPosts(examTrack?: CommunicationTrackScope): Promise<CommunityPostDto[]> {
    const all = await this.repository.listCommunityPosts();
    if (!examTrack || examTrack === "ALL") return all;
    return all.filter((p) => p.examTrack === "ALL" || p.examTrack === examTrack);
  }

  async createCommunityPost(
    user: AuthenticatedUser,
    input: CreateCommunityPostInput,
  ): Promise<CommunityPostDto> {
    return this.repository.createCommunityPost(
      { id: user.id, name: this.resolveDisplayName(user), role: user.role },
      input,
    );
  }

  async addCommunityReply(
    user: AuthenticatedUser,
    postId: string,
    input: CreateCommunityReplyInput,
  ): Promise<CommunityReplyDto> {
    const post = await this.repository.getCommunityPostById(postId);
    if (!post) {
      throw new CommunicationNotFoundError(`Community post not found: ${postId}`);
    }
    return this.repository.addCommunityReply(
      postId,
      { id: user.id, name: this.resolveDisplayName(user), role: user.role },
      input,
    );
  }

  async updateCommunityPostStatus(
    user: AuthenticatedUser,
    postId: string,
    status: CommunityPostStatus,
  ): Promise<CommunityPostDto> {
    this.assertPrivileged(user);
    const post = await this.repository.getCommunityPostById(postId);
    if (!post) {
      throw new CommunicationNotFoundError(`Community post not found: ${postId}`);
    }
    return this.repository.updateCommunityPostStatus(postId, status);
  }

  async deleteCommunityPost(user: AuthenticatedUser, postId: string): Promise<{ deleted: true }> {
    const post = await this.repository.getCommunityPostById(postId);
    if (!post) {
      throw new CommunicationNotFoundError(`Community post not found: ${postId}`);
    }
    const isAdmin = ["INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role);
    const isStudentOwner = user.role === "STUDENT" && post.authorId === user.id;
    if (!isAdmin && !isStudentOwner) {
      throw new CommunicationForbiddenError(
        "Faculty cannot delete community posts. Only administrators or the student author may delete a thread.",
      );
    }
    await this.repository.deleteCommunityPost(postId);
    return { deleted: true };
  }

  async deleteCommunityReply(
    user: AuthenticatedUser,
    postId: string,
    replyId: string,
  ): Promise<{ deleted: true }> {
    const post = await this.repository.getCommunityPostById(postId);
    if (!post) {
      throw new CommunicationNotFoundError(`Community post not found: ${postId}`);
    }
    const targetReply = post.replies.find((r) => r.id === replyId);
    if (!targetReply) {
      throw new CommunicationNotFoundError(`Community reply not found: ${replyId}`);
    }
    const isAdmin = ["INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role);
    const isStudentOwner = user.role === "STUDENT" && targetReply.authorId === user.id;
    if (!isAdmin && !isStudentOwner) {
      throw new CommunicationForbiddenError(
        "Only administrators or the reply author may delete community chat messages.",
      );
    }
    await this.repository.deleteCommunityReply(postId, replyId);
    return { deleted: true };
  }

  async listPolls(
    user: AuthenticatedUser,
    examTrack?: CommunicationTrackScope,
  ): Promise<PollDto[]> {
    const all = await this.repository.listPolls(user.id);
    if (!examTrack || examTrack === "ALL") return all;
    return all.filter((p) => p.examTrack === "ALL" || p.examTrack === examTrack);
  }

  async createPoll(user: AuthenticatedUser, input: CreatePollInput): Promise<PollDto> {
    this.assertAdmin(user);
    return this.repository.createPoll({ id: user.id, name: this.resolveDisplayName(user) }, input);
  }

  async votePoll(user: AuthenticatedUser, pollId: string, optionId: string): Promise<PollDto> {
    const existing = await this.repository.getPollById(pollId);
    if (!existing) {
      throw new CommunicationNotFoundError(`Poll not found: ${pollId}`);
    }
    return this.repository.votePoll(pollId, user.id, optionId);
  }

  async deletePoll(user: AuthenticatedUser, pollId: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const existing = await this.repository.getPollById(pollId);
    if (!existing) {
      throw new CommunicationNotFoundError(`Poll not found: ${pollId}`);
    }
    await this.repository.deletePoll(pollId);
    return { deleted: true };
  }

  async listCalendarEvents(examTrack?: CommunicationTrackScope): Promise<CalendarEventDto[]> {
    const all = await this.repository.listCalendarEvents();
    if (!examTrack || examTrack === "ALL") return all;
    return all.filter((e) => e.examTrack === "ALL" || e.examTrack === examTrack);
  }

  async createCalendarEvent(
    user: AuthenticatedUser,
    input: CreateCalendarEventInput,
  ): Promise<CalendarEventDto> {
    this.assertPrivileged(user);
    if (new Date(input.endsAt).getTime() < new Date(input.startsAt).getTime()) {
      throw new Error("Calendar event end date must be on or after the start date.");
    }
    return this.repository.createCalendarEvent(
      { id: user.id, name: this.resolveDisplayName(user) },
      input,
    );
  }

  async deleteCalendarEvent(user: AuthenticatedUser, id: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const existing = await this.repository.getCalendarEventById(id);
    if (!existing) {
      throw new CommunicationNotFoundError(`Calendar event not found: ${id}`);
    }
    await this.repository.deleteCalendarEvent(id);
    return { deleted: true };
  }
}
