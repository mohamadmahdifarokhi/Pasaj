import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { StorefrontsService } from './storefronts.service';
import { BrandingAssetService, BrandingAssetType } from './branding-asset.service';
import { DnsVerificationService } from './dns-verification.service';
import { SslProvisioningService } from './ssl-provisioning.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateThemeDto } from './dto/update-theme.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { UpdateSEODto } from './dto/update-seo.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UpdateSocialLinksDto } from './dto/update-social-links.dto';
import { SetCustomDomainDto } from './dto/set-custom-domain.dto';

@Controller('storefronts')
export class StorefrontsController {
  constructor(
    private readonly storefrontsService: StorefrontsService,
    private readonly brandingAssetService: BrandingAssetService,
    private readonly dnsVerificationService: DnsVerificationService,
    private readonly sslProvisioningService: SslProvisioningService,
  ) {}

  /**
   * Get current user's storefront
   * Requirements: 6.1, 6.8
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyStorefront(@Request() req: any) {
    return this.storefrontsService.getStorefrontByUserId(req.user.userId);
  }

  /**
   * Get storefront by slug (public endpoint)
   * Requirements: 6.1
   */
  @Get(':slug')
  async getStorefrontBySlug(@Param('slug') slug: string) {
    // Increment view count
    await this.storefrontsService.incrementViews(slug);
    return this.storefrontsService.getStorefrontBySlug(slug);
  }

  /**
   * Update storefront theme
   * Requirements: 6.1
   */
  @Patch('me/theme')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateTheme(@Request() req: any, @Body() updateThemeDto: UpdateThemeDto) {
    return this.storefrontsService.updateTheme(req.user.userId, updateThemeDto);
  }

  /**
   * Update storefront branding configuration
   * Requirements: 25.1, 25.2, 25.3, 25.4, 25.8, 25.10
   *
   * Allows updating: logo, coverImage, favicon, customFont,
   * brandPrimaryColor, brandSecondaryColor, showPoweredBy.
   * Enterprise tier required to set showPoweredBy to false.
   */
  @Patch('me/branding')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateBranding(@Request() req: any, @Body() updateBrandingDto: UpdateBrandingDto) {
    return this.storefrontsService.updateBranding(req.user.userId, updateBrandingDto);
  }

  /**
   * Upload a branding image (logo, cover, or favicon).
   * Stores the optimized image and persists its URL on the storefront branding.
   * POST /api/storefronts/me/branding/upload?type=logo|cover|favicon
   * Requirements: 25.2 (custom logo), 25.8 (custom favicon)
   */
  @Post('me/branding/upload')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  async uploadBrandingImage(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
    @Query('type') type: string,
  ) {
    if (!file) {
      throw new BadRequestException('فایلی ارسال نشده است');
    }

    const validTypes: BrandingAssetType[] = ['logo', 'cover', 'favicon'];
    if (!validTypes.includes(type as BrandingAssetType)) {
      throw new BadRequestException('نوع تصویر نامعتبر است (logo، cover یا favicon)');
    }

    const userId = req.user.userId;
    const assetType = type as BrandingAssetType;

    // Make sure a storefront exists (older accounts may not have one yet)
    await this.storefrontsService.ensureStorefront(userId);

    const result = await this.brandingAssetService.uploadBrandingImage(
      file.buffer,
      file.mimetype,
      userId,
      assetType,
    );

    // Persist the new URL onto the storefront branding
    const fieldMap: Record<BrandingAssetType, 'logo' | 'coverImage' | 'favicon'> = {
      logo: 'logo',
      cover: 'coverImage',
      favicon: 'favicon',
    };
    const field = fieldMap[assetType];
    await this.storefrontsService.updateBranding(userId, { [field]: result.url } as any);

    return {
      message: 'تصویر با موفقیت آپلود شد',
      type: assetType,
      field,
      url: result.url,
      width: result.width,
      height: result.height,
      size: result.size,
    };
  }

  /**
   * Update storefront SEO
   * Requirements: 6.1
   */
  @Patch('me/seo')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateSEO(@Request() req: any, @Body() updateSEODto: UpdateSEODto) {
    return this.storefrontsService.updateSEO(req.user.userId, updateSEODto);
  }

  /**
   * Update storefront settings
   * Requirements: 6.1
   */
  @Patch('me/settings')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateSettings(@Request() req: any, @Body() updateSettingsDto: UpdateSettingsDto) {
    return this.storefrontsService.updateSettings(req.user.userId, updateSettingsDto);
  }

  /**
   * Update storefront social links
   * Requirements: 6.8
   */
  @Patch('me/social-links')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateSocialLinks(@Request() req: any, @Body() updateSocialLinksDto: UpdateSocialLinksDto) {
    return this.storefrontsService.updateSocialLinks(req.user.userId, updateSocialLinksDto);
  }

  /**
   * Set a custom domain for the storefront
   * Only available for Growth and Enterprise tier users.
   * Returns the storefront with the new domain and DNS verification token.
   * Requirements: 17.1, 17.9
   */
  @Post('custom-domain')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async setCustomDomain(@Request() req: any, @Body() setCustomDomainDto: SetCustomDomainDto) {
    return this.storefrontsService.setCustomDomain(req.user.userId, setCustomDomainDto.domain);
  }

  /**
   * Get DNS configuration instructions for the custom domain
   * Returns the DNS records the user needs to configure and step-by-step instructions.
   * Requirements: 17.2
   */
  @Get('custom-domain/dns-instructions')
  @UseGuards(JwtAuthGuard)
  async getDnsInstructions(@Request() req: any) {
    return this.storefrontsService.getDnsInstructions(req.user.userId);
  }

  /**
   * Verify DNS configuration for the custom domain.
   * Checks CNAME/A records and marks domain as verified on success.
   * Requirements: 17.3, 17.7
   */
  @Post('custom-domain/verify')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async verifyCustomDomain(@Request() req: any) {
    return this.dnsVerificationService.verifyDomain(req.user.userId);
  }

  /**
   * Remove the custom domain from the storefront
   * Requirements: 17.1, 17.9
   */
  @Delete('custom-domain')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async removeCustomDomain(@Request() req: any) {
    return this.storefrontsService.removeCustomDomain(req.user.userId);
  }

  /**
   * Provision SSL certificate for a verified custom domain.
   * Called after DNS verification succeeds.
   * Requirements: 17.4, 17.8
   */
  @Post('custom-domain/ssl')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async provisionSsl(@Request() req: any) {
    return this.sslProvisioningService.provisionCertificate(req.user.userId);
  }

  /**
   * Resolve a custom domain to its storefront slug.
   * Used by the Next.js middleware for custom domain routing.
   * This is a public endpoint (no auth required) — only returns slug for verified domains.
   * Requirements: 17.5
   */
  @Get('custom-domain/resolve')
  async resolveCustomDomain(@Query('domain') domain: string) {
    if (!domain) throw new NotFoundException('Domain not found');
    const result = await this.storefrontsService.resolveCustomDomain(domain);
    if (!result) throw new NotFoundException('Domain not found');
    return result;
  }
}
