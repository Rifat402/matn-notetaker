import { FONT_SCALE_MAX, FONT_SCALE_MIN, useReaderStore } from './readerStore';

describe('useReaderStore', () => {
  beforeEach(() => useReaderStore.setState({ tool: 'select', color: 'yellow', fontScale: 1, activeAnnotationId: null, tocOpen: false }));

  it('switches tools and colours', () => {
    useReaderStore.getState().setTool('pen');
    useReaderStore.getState().setColor('red');
    expect(useReaderStore.getState()).toMatchObject({ tool: 'pen', color: 'red' });
  });

  it('keeps the type size within bounds', () => {
    for (let i = 0; i < 20; i += 1) useReaderStore.getState().enlargeText();
    expect(useReaderStore.getState().fontScale).toBe(FONT_SCALE_MAX);
    for (let i = 0; i < 20; i += 1) useReaderStore.getState().shrinkText();
    expect(useReaderStore.getState().fontScale).toBe(FONT_SCALE_MIN);
  });

  it('remembers the pencil case but not the open note', () => {
    useReaderStore.getState().setColor('green');
    useReaderStore.getState().setActiveAnnotation('a1');
    const saved = JSON.parse(localStorage.getItem('matn-reader-preferences')!);
    expect(saved.state).toEqual({ tool: 'select', color: 'green', fontScale: 1 });
  });
});
