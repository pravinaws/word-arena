import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import * as fs from 'fs';
import * as path from 'path';
import { ALL_ENTITIES } from './database/entities';
import { SeedService } from './database/seed.service';
import { JWT_SECRET, JwtStrategy } from './auth/jwt.guard';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { MailService } from './auth/mail.service';
import { WalletService } from './wallet/wallet.service';
import { WalletController } from './wallet/wallet.controller';
import { UsersController } from './users/users.controller';
import { GamesController } from './games/games.controller';
import { StagesController } from './games/stages.controller';
import { ReferralsController } from './referrals/referrals.controller';
import { SocialController } from './social/social.controller';
import { LeaderboardController } from './leaderboard/leaderboard.controller';
import { AdminController } from './admin/admin.controller';
import { MatchesService } from './matches/matches.service';
import { MatchesGateway } from './matches/matches.gateway';
import { MatchesController } from './matches/matches.controller';
import { CrosswordService } from './crossword/crossword.service';
import { CrosswordController } from './crossword/crossword.controller';
import { CrosswordGateway } from './crossword/crossword.gateway';
import { WordChainGateway } from './games/word-chain.gateway';
import { HealthController } from './health.controller';

function buildTypeOrmConfig() {
  const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();
  if (dbType === 'mysql') {
    return {
      type: 'mysql' as const,
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      username: process.env.DB_USER || 'wra_user',
      password: process.env.DB_PASSWORD || 'wra_password',
      database: process.env.DB_NAME || 'word_rush_arena',
      entities: ALL_ENTITIES,
      synchronize: true,
    };
  }

  const sqlitePath = path.resolve(
    process.cwd(),
    process.env.SQLITE_PATH || './data/word_rush_arena.sqlite',
  );
  const dir = path.dirname(sqlitePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return {
    type: 'sqljs' as const,
    location: sqlitePath,
    autoSave: true,
    entities: ALL_ENTITIES,
    synchronize: true,
  };
}

@Module({
  imports: [
    TypeOrmModule.forRoot(buildTypeOrmConfig()),
    TypeOrmModule.forFeature(ALL_ENTITIES),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: JWT_SECRET,
      signOptions: { expiresIn: '365d' },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    UsersController,
    GamesController,
    StagesController,
    WalletController,
    ReferralsController,
    SocialController,
    LeaderboardController,
    MatchesController,
    CrosswordController,
    AdminController,
  ],
  providers: [
    SeedService,
    JwtStrategy,
    MailService,
    AuthService,
    WalletService,
    MatchesService,
    MatchesGateway,
    CrosswordService,
    CrosswordGateway,
    WordChainGateway,
  ],
})
export class AppModule {}
