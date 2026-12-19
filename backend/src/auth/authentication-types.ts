import type { UserDto } from '@matn/contracts';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UserDto;
  }
}
