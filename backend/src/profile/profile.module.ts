import { Global, Module } from '@nestjs/common';
import { StorageGateway } from '../storage/storage-gateway.js';
import { SupabaseStorageGateway } from '../storage/supabase-storage.gateway.js';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';
import { ProfileViews } from './profile-views.js';

/**
 * The signed-in wallet's profile (display name, avatar via Supabase Storage
 * signed uploads), and ProfileViews, which every route that returns a
 * profile uses to add the avatar URL. Global, so auth and members can use it.
 */
@Global()
@Module({
  controllers: [ProfileController],
  providers: [
    { provide: StorageGateway, useClass: SupabaseStorageGateway },
    ProfileViews,
    ProfileService,
  ],
  exports: [ProfileViews],
})
export class ProfileModule {}
