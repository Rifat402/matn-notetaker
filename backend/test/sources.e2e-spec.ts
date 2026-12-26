import request from 'supertest';
import { createTestApp, signedInAgent, type TestApp } from './support/test-app.js';

describe('Sources (API)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ sources: true });
  });
  afterAll(() => testApp.close());

  it('finds an ayah by surah:ayah, in Western or Arabic digits', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body } = await agent.get('/api/sources/quran/lookup').query({ ref: '2:255' }).expect(200);
    expect(body).toEqual([
      { kind: 'ayah', surah: 2, ayah: 255, surahName: 'البقرة', text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ' },
    ]);
    const { body: arabic } = await agent.get('/api/sources/quran/lookup').query({ ref: '٢:٢٥٥' }).expect(200);
    expect(arabic).toEqual(body);
    await agent.get('/api/sources/quran/lookup').query({ ref: '2:999' }).expect(200, []);
    await agent.get('/api/sources/quran/lookup').query({ ref: '255' }).expect(400);
  });

  it('finds every chain under a hadith number, or one variant', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body } = await agent.get('/api/sources/bukhari/lookup').query({ ref: '402' }).expect(200);
    expect(body.map((hadith: { label: string }) => hadith.label)).toEqual(['402', '402.2']);
    const { body: variant } = await agent.get('/api/sources/bukhari/lookup').query({ ref: '٤٠٢٫٢' }).expect(200);
    expect(variant).toEqual([
      { kind: 'hadith', collection: 'bukhari', number: 402, variant: 2, label: '402.2', text: 'حديث ثان بالإسناد الآخر' },
    ]);
    await agent.get('/api/sources/muslim/lookup').query({ ref: '402' }).expect(200, []);
  });

  it('searches ignoring harakat, within one collection', async () => {
    const { agent } = await signedInAgent(testApp.app);
    const { body: ayat } = await agent.get('/api/sources/quran/search').query({ q: 'الحمد لله' }).expect(200);
    expect(ayat.map((ayah: { surah: number; ayah: number }) => `${ayah.surah}:${ayah.ayah}`)).toEqual(['1:2', '6:1']);
    const { body: hadiths } = await agent.get('/api/sources/muslim/search').query({ q: 'إنما الاعمال' }).expect(200);
    expect(hadiths.map((hadith: { label: string }) => hadith.label)).toEqual(['1907']);
    await agent.get('/api/sources/quran/search').query({ q: 'ا' }).expect(400);
  });

  it('refuses unknown collections and strangers', async () => {
    const { agent } = await signedInAgent(testApp.app);
    await agent.get('/api/sources/muwatta/lookup').query({ ref: '1' }).expect(400);
    await request(testApp.app.getHttpServer()).get('/api/sources/quran/lookup').query({ ref: '1:1' }).expect(401);
  });
});
