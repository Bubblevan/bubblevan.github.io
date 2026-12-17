'use strict';
// Free, on-device title/excerpt translation; optional provider hook stays isolated here.
window.readingTranslation = (() => {
  let translatorPromise;
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem('reading-translations-v1') || '{}'); } catch {}
  const key = (text, field) => field + ':' + text;
  function cached(text, field) { return cache[key(text, field)] || ''; }
  function online(text) {
    window.open('https://translate.google.com/?sl=en&tl=zh-CN&text=' + encodeURIComponent(text) + '&op=translate', '_blank', 'noopener,noreferrer');
  }
  async function translate(text, field = 'title', button) {
    text = text.slice(0, field === 'title' ? 500 : 600);
    const saved = cached(text, field);
    if (saved) return saved;
    if (!('Translator' in self)) { online(text); return ''; }
    const original = button?.textContent;
    if (button) { button.disabled = true; button.textContent = translatorPromise ? '正在翻译…' : '首次准备翻译语言包…'; }
    try {
      if (!translatorPromise) {
        translatorPromise = (async () => {
          const availability = await Translator.availability({sourceLanguage:'en', targetLanguage:'zh'});
          if (availability === 'unavailable') return null;
          return Translator.create({sourceLanguage:'en', targetLanguage:'zh', monitor(m) {
            m.addEventListener('downloadprogress', e => { if (button) button.textContent = '下载语言包 ' + Math.round(e.loaded * 100) + '%'; });
          }});
        })();
      }
      const translator = await translatorPromise;
      if (!translator) { online(text); return ''; }
      const translated = await translator.translate(text);
      cache[key(text, field)] = translated;
      const entries = Object.entries(cache).slice(-300);
      cache = Object.fromEntries(entries);
      try { localStorage.setItem('reading-translations-v1', JSON.stringify(cache)); } catch {}
      return translated;
    } catch (error) {
      translatorPromise = null;
      online(text);
      return '';
    } finally {
      if (button) { button.disabled = false; button.textContent = original; }
    }
  }
  return {cached, translate, online};
})();
