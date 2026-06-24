import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';

export interface VerificationReviewJob {
  requestId: string;
  userId: string;
  instagramUsername: string;
  screenshotUrl: string;
  submittedAt: Date;
}

@Processor('verification-review')
export class VerificationReviewProcessor {
  private readonly logger = new Logger(VerificationReviewProcessor.name);

  /**
   * Process verification review job
   * Requirement 2.8: Queue for manual review with 24-hour SLA
   *
   * This processor handles the manual review queue. In a production system,
   * this would:
   * 1. Send notifications to admin reviewers
   * 2. Track SLA compliance (24-hour deadline)
   * 3. Send reminders if review is pending
   * 4. Escalate if SLA is at risk
   */
  @Process()
  async handleVerificationReview(job: Job<VerificationReviewJob>) {
    this.logger.log(`Processing verification review job ${job.id}`);

    const { requestId, userId, instagramUsername, screenshotUrl, submittedAt } = job.data;

    try {
      // Calculate time since submission
      const hoursSinceSubmission = (Date.now() - submittedAt.getTime()) / (1000 * 60 * 60);

      // Log the review request
      this.logger.log(
        `Verification review queued for user ${userId}, Instagram: ${instagramUsername}`,
      );
      this.logger.log(`Screenshot URL: ${screenshotUrl}`);
      this.logger.log(`Hours since submission: ${hoursSinceSubmission.toFixed(2)}`);

      // In production, this would:
      // 1. Send notification to admin dashboard
      // 2. Send email to review team
      // 3. Create a review task in admin panel
      // 4. Set up SLA tracking

      // For now, we'll just log that it's queued
      this.logger.log(`Verification review job ${job.id} queued successfully`);

      // Check if approaching SLA deadline (20 hours = 83% of 24 hours)
      if (hoursSinceSubmission > 20) {
        this.logger.warn(
          `Verification review ${requestId} approaching SLA deadline (${hoursSinceSubmission.toFixed(2)} hours)`,
        );
        // In production: Send escalation notification
      }

      return {
        success: true,
        requestId,
        queuedAt: new Date(),
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to process verification review job ${job.id}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Handle job completion
   */
  @Process('completed')
  async handleCompleted(job: Job<VerificationReviewJob>) {
    this.logger.log(`Verification review job ${job.id} completed`);
  }

  /**
   * Handle job failure
   */
  @Process('failed')
  async handleFailed(job: Job<VerificationReviewJob>) {
    this.logger.error(`Verification review job ${job.id} failed`);
  }
}
