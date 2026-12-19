import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { HttpShamelaGateway } from './http-shamela.gateway.js';
import { LibraryReaderClient } from './library-reader.client.js';
import { LocalShamelaCatalog } from './local-shamela.catalog.js';
import { LocalShamelaGateway } from './local-shamela.gateway.js';
import { LocalWholeBookSource } from './local-whole-book.source.js';
import { NoShamelaCatalog } from './no-shamela.catalog.js';
import { NoWholeBookSource } from './no-whole-book.source.js';
import { ShamelaCatalog } from './shamela-catalog.js';
import { ShamelaExceptionFilter } from './shamela-exception.filter.js';
import { ShamelaHttpClient } from './shamela-http.client.js';
import { ShamelaLibraryController } from './shamela-library.controller.js';
import { ShamelaGateway } from './shamela.gateway.js';
import { WholeBookSource } from './whole-book-source.js';

const readsLocalLibrary = (config: ConfigService<Env, true>) => config.get('SHAMELA_SOURCE') === 'library';

/** Binds the Shamela ports to shamela.ws or to a local library, by SHAMELA_SOURCE. */
@Module({
  controllers: [ShamelaLibraryController],
  providers: [
    ShamelaHttpClient,
    LibraryReaderClient,
    HttpShamelaGateway,
    LocalShamelaGateway,
    LocalShamelaCatalog,
    NoShamelaCatalog,
    LocalWholeBookSource,
    NoWholeBookSource,
    {
      provide: ShamelaGateway,
      inject: [ConfigService, HttpShamelaGateway, LocalShamelaGateway],
      useFactory: (config: ConfigService<Env, true>, web: HttpShamelaGateway, local: LocalShamelaGateway) =>
        readsLocalLibrary(config) ? local : web,
    },
    {
      provide: ShamelaCatalog,
      inject: [ConfigService, NoShamelaCatalog, LocalShamelaCatalog],
      useFactory: (config: ConfigService<Env, true>, none: NoShamelaCatalog, local: LocalShamelaCatalog) =>
        readsLocalLibrary(config) ? local : none,
    },
    {
      provide: WholeBookSource,
      inject: [ConfigService, NoWholeBookSource, LocalWholeBookSource],
      useFactory: (config: ConfigService<Env, true>, none: NoWholeBookSource, local: LocalWholeBookSource) =>
        readsLocalLibrary(config) ? local : none,
    },
    { provide: APP_FILTER, useClass: ShamelaExceptionFilter },
  ],
  exports: [ShamelaGateway, WholeBookSource],
})
export class ShamelaModule {}
