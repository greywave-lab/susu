import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './env.schema.js';

export interface AppConfigOptions {
  /** .env files to load. Defaults to `.env`. Pass `[]` to load none. */
  envFilePath?: string | string[];
}

/** Global configuration, validated against `envSchema` at startup. */
@Module({})
export class AppConfigModule {
  static forRoot(options: AppConfigOptions = {}): DynamicModule {
    const envFilePath = options.envFilePath ?? '.env';
    return {
      module: AppConfigModule,
      global: true,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath,
          ignoreEnvFile: Array.isArray(envFilePath) && envFilePath.length === 0,
          validationSchema: envSchema,
        }),
      ],
      exports: [ConfigModule],
    };
  }
}
