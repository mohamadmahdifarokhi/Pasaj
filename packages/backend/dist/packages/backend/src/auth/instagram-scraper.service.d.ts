export declare class InstagramScraperService {
    private readonly logger;
    private readonly VERIFICATION_TIMEOUT;
    private readonly USER_AGENT;
    validateStoryVerification(username: string, code: string): Promise<boolean>;
    validatePostVerification(username: string, code: string): Promise<boolean>;
    validateBioVerification(username: string, verificationUrl: string): Promise<boolean>;
    private fetchUserStories;
    private fetchRecentPosts;
    private fetchPostsViaPublicApi;
    private fetchUserBio;
    private fetchUserBioViaWebScraping;
    private containsVerificationCode;
}
//# sourceMappingURL=instagram-scraper.service.d.ts.map