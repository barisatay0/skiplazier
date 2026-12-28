/**
 * SkipLazier — Languages. English texts are their own keys, so the code stays readable
 * and a missing translation falls back to English. tests/unit/i18n.test.js finds gaps.
 */

export const TURKISH = {
  // Frame
  'On': 'Açık', 'Off': 'Kapalı', 'Sections': 'Bölümler', 'Video': 'Video', 'Filters': 'Filtreler',
  'Stats': 'Kazanç', 'Settings': 'Ayarlar', 'Close': 'Kapat', 'Undo': 'Geri al', 'Cancel': 'Vazgeç',
  'Save': 'Kaydet', 'Saved': 'Kaydedildi', 'Add': 'Ekle', 'Show': 'Göster', 'Hide': 'Gizle', 'None': 'Yok', 'Nothing': 'Hiçbiri',
  'Something went wrong.': 'Bir şeyler ters gitti.',
  'Could not save the setting.': 'Ayar kaydedilemedi.',

  // Welcome
  'What should SkipLazier do for you?': 'SkipLazier senin için ne yapsın?',
  'Skip sponsors and filler on YouTube': 'YouTube\'da sponsorları ve gereksiz yerleri atla',
  'With times submitted by other viewers': 'Diğer izleyicilerin girdiği sürelerle',
  'Skip intros and recaps of series': 'Dizilerin jeneriğini ve özetini atla',
  'On Netflix, Prime Video, Disney+ and others': 'Netflix, Prime Video, Disney+ ve diğerlerinde',
  'Go straight to the next episode': 'Hemen sonraki bölüme geç',
  'Skips the credits when the site offers it': 'Site izin verdiğinde bitiş jeneriğini atlar',
  'Hide gore, horror and explicit scenes': 'Kanlı, korkunç ve cinsel sahneleri gizle',
  'Where such scenes are known. Not a guarantee for children.': 'Yalnızca bilinen sahnelerde. Çocuklar için garanti değildir.',
  'Start': 'Başla',
  'You can change all of this under Filters.': 'Hepsini Filtreler bölümünden değiştirebilirsin.',

  'To keep SkipLazier at hand, pin it from the puzzle icon in the browser toolbar.': 'SkipLazier elinin altında olsun istersen tarayıcı çubuğundaki yapboz simgesinden sabitle.',

  // Help and about
  'Help and about': 'Yardım ve hakkında',
  'SkipLazier skips the parts of a video you do not want to see. It is free and open source, needs no account and does not track you.': 'SkipLazier videoda görmek istemediğin yerleri atlar. Ücretsiz ve açık kaynaklıdır, hesap istemez ve seni takip etmez.',
  'Keys on the video': 'Videodaki tuşlar', 'Undo a skip': 'Atlamayı geri al', 'Accept an offer to skip': 'Atlama sorusunu onayla',
  'Mark where a part starts and ends': 'Bir yerin başını ve sonunu işaretle',
  'Nothing is skipped?': 'Hiçbir şey atlanmıyor mu?',
  'Reload pages that were open before SkipLazier was installed.': 'SkipLazier kurulmadan önce açık olan sayfaları yenile.',
  'Look under Filters whether the category is on.': 'Filtreler bölümünde kategorinin açık olduğuna bak.',
  'For many videos no times are known yet. Mark the part yourself, or scan with AI.': 'Birçok videonun süreleri henüz bilinmiyor. Yeri kendin işaretle ya da yapay zekâyla tara.',
  'Source code': 'Kaynak kodu', 'Report a problem': 'Sorun bildir', 'License: GPL-3.0': 'Lisans: GPL-3.0',

  // Video
  'No video on this page': 'Bu sayfada video yok',
  'Open a video on YouTube, Netflix, Prime Video or another site, and the parts to skip show up here.': 'YouTube, Netflix, Prime Video ya da başka bir sitede video aç; atlanacak yerler burada görünür.',
  'Try it on a video': 'Bir videoda dene',
  'Reload page': 'Sayfayı yenile',
  'Video already open? Pages from before SkipLazier was installed need one reload.': 'Video zaten açık mı? SkipLazier kurulmadan önce açılan sayfaları bir kez yenilemek gerekir.',
  'Start the video first.': 'Önce videoyu başlat.',
  '{n} part': '{n} yer', '{n} parts': '{n} yer',
  'SkipLazier is off, so this video plays in full.': 'SkipLazier kapalı, video baştan sona oynar.',
  'Nothing is skipped here, as you wished.': 'İstediğin gibi, burada hiçbir şey atlanmıyor.',
  'Nothing to skip is known for this video yet.': 'Bu videoda atlanacak bir yer henüz bilinmiyor.',
  '{parts} found, in categories you have turned off.': '{parts} bulundu, ama kapattığın kategorilerde.',
  '{parts} to handle as you set.': '{parts} için ayarladığın işlem yapılacak.',
  '{parts} to skip, saving you {time}.': '{parts} atlanacak, {time} kazanacaksın.',
  '{n} more to handle.': '{n} yer için de ayarladığın işlem yapılacak.',
  'Turn on': 'Aç', 'Turn on {name}': '{name} kategorisini aç',
  'Watch from {time}': '{time} konumundan izle',
  'Remove {name}': '{name} kaydını kaldır',
  'Remove {name} at {time}': '{time} konumundaki {name} kaydını kaldır',
  '{name} at {time} removed.': '{name} kaldırıldı ({time}).',
  '{name} at {time} saved.': '{name} kaydedildi ({time}).',
  '{name} removed.': '{name} kaldırıldı.',
  'Could not remove it.': 'Kaldırılamadı.', 'Could not undo.': 'Geri alınamadı.',

  // Add a skip
  'Add a skip': 'Yer ekle', 'Share': 'Paylaş',
  'Mark it while I watch': 'İzlerken işaretle',
  'Or press Shift+A on the video, once where the part starts and once where it ends.': 'Ya da videoda Shift+A\'ya bas: bir kez başladığı, bir kez bittiği yerde.',
  'From': 'Başlangıç', 'To': 'Bitiş', 'Now': 'Şimdi',
  'Start at the current position': 'Şu anki konumdan başlat', 'End at the current position': 'Şu anki konumda bitir',
  'What is it?': 'Bu ne?', 'Note (optional)': 'Not (isteğe bağlı)', 'Save skip': 'Kaydet',
  'Enter a start time like 1:30.': '1:30 gibi bir başlangıç gir.',
  'Enter an end time like 2:15.': '2:15 gibi bir bitiş gir.',
  'The end has to be later than the start.': 'Bitiş, başlangıçtan sonra olmalı.',
  'Could not save the skip.': 'Kaydedilemedi.', 'Could not be saved': 'Kaydedilemedi',
  'Saved, but {name} is turned off.': 'Kaydedildi, ama {name} kapalı.',
  'Could not copy the code.': 'Kod kopyalanamadı.',
  'There is nothing to share.': 'Paylaşılacak bir şey yok.',
  'Code copied. Others paste it under Settings, Lists and codes.': 'Kod kopyalandı. Karşı taraf Ayarlar, Listeler ve kodlar bölümüne yapıştırır.',

  // Channel rules
  'Only for {name}': 'Yalnızca {name} için',
  'Never skip here': 'Burada hiç atlama',
  'For creators you want to support, for example': 'Örneğin desteklemek istediğin kanallar için',
  'Always skip the first': 'Hep atla: baştan', 'Always skip the last': 'Hep atla: sondan', 'seconds': 'saniye',
  'Never skips': 'Hiç atlamaz', 'first {n} s': 'ilk {n} sn', 'last {n} s': 'son {n} sn',

  // Filters
  'On the video: U undoes a skip, Shift+S accepts one, Shift+A marks a new part.': 'Videodayken: U atlamayı geri alır, Shift+S soruyu onaylar, Shift+A yeni bir yer işaretler.',
  'Pacing': 'Akış', 'Sensitive scenes': 'Hassas sahneler',
  'Skip': 'Atla', 'Ask first': 'Önce sor', 'Play at 2×': '2× oynat', 'Mute': 'Sesi kapat', 'Hide picture': 'Görüntüyü gizle',
  'Filler': 'Gereksiz yer', 'Slow scenes that don\'t move the plot': 'Hikâyeyi ilerletmeyen sahneler',
  'Intro': 'Jenerik', 'Opening credits and theme songs': 'Açılış jeneriği ve müziği',
  'Outro': 'Kapanış', 'End credits and closing scenes': 'Bitiş jeneriği ve kapanış',
  'Recap': 'Özet', '"Previously on…" summaries': '"Önceki bölümlerde…" özetleri',
  'Sponsor': 'Sponsor', 'Ad reads and product placement': 'Reklam ve ürün tanıtımı',
  'Gore': 'Kanlı sahne', 'Blood and graphic injuries': 'Kan ve ağır yaralanmalar',
  'Horror': 'Korku', 'Jumpscares, screaming, tension': 'Ani korkutmalar, çığlık, gerilim',
  'Explicit scenes': 'Cinsel sahne', 'Nudity and intimate scenes': 'Çıplaklık ve yakınlaşma',

  // Stats
  'Nothing skipped yet': 'Henüz bir şey atlanmadı',
  'After the first skip, the time you got back is counted here.': 'İlk atlamadan sonra kazandığın süre burada birikir.',
  'of video you did not have to sit through': 'boyunca izlemek zorunda kalmadın',
  '{n}h': '{n}sa', '{n}m': '{n}dk', '{n}s': '{n}sn',

  // Settings
  'Appearance': 'Görünüm', 'Theme': 'Tema', 'Language': 'Dil', 'Same as the browser': 'Tarayıcıyla aynı',
  'AI detection': 'Yapay zekâ ile bulma',
  'Finds parts to skip from a video\'s transcript, with your own API key or a model on your computer.': 'Videonun altyazısından atlanacak yerleri bulur. Kendi API anahtarını ya da bilgisayarındaki bir modeli kullanır.',
  'Scan new videos automatically': 'Yeni videoları kendiliğinden tara',
  'Only when nothing else is known about the video': 'Yalnızca video hakkında başka bilgi yoksa',
  'Provider': 'Sağlayıcı', 'Google Gemini (recommended)': 'Google Gemini (önerilen)', 'Groq': 'Groq',
  'Anthropic Claude': 'Anthropic Claude', 'OpenAI': 'OpenAI',
  'On my computer (Ollama, LM Studio)': 'Bilgisayarımda (Ollama, LM Studio)', 'Local AI': 'Yerel yapay zekâ',
  'Server address': 'Sunucu adresi', 'Model': 'Model', 'Model ID': 'Model kimliği', 'Another model…': 'Başka bir model…',
  'API key': 'API anahtarı', 'Get a key': 'Anahtar al', 'Usually not needed': 'Genelde gerekmez',
  'Show API key': 'API anahtarını göster', 'Hide API key': 'API anahtarını gizle',
  'Test connection': 'Bağlantıyı dene', 'Connected to {name}.': 'Bağlandı: {name}.', 'No connection.': 'Bağlanılamadı.',
  'AI settings saved.': 'Yapay zekâ ayarları kaydedildi.', 'Not saved.': 'Kaydedilmedi.',
  'Enter a model ID.': 'Bir model kimliği gir.', 'Enter an API key first.': 'Önce bir API anahtarı gir.',
  'The provider did not answer.': 'Sağlayıcı yanıt vermedi.',
  'Automatic scans per month': 'Aylık otomatik tarama sınırı',
  '{n} scans so far this month': 'Bu ay {n} tarama yapıldı',
  '{n} of {total} scans left this month': 'Bu ay {total} taramadan {n} kaldı',
  'Not set up': 'Kurulmadı', 'automatic': 'otomatik', 'on request': 'istediğinde',
  'Where skips come from': 'Atlama kaynakları', '{n} of {total} on': '{n}/{total} açık',
  'Skip buttons of the site': 'Sitenin kendi atla düğmeleri',
  'Presses “Skip intro” for you on Netflix, Prime Video, Disney+, Crunchyroll, HBO Max and Paramount+': 'Netflix, Prime Video, Disney+, Crunchyroll, HBO Max ve Paramount+ üzerinde “Jeneriği atla” düğmesine senin yerine basar',
  'Chapter titles': 'Bölüm başlıkları',
  'YouTube chapters named Sponsor, Intro or Outro': 'Sponsor, Intro ya da Outro adlı YouTube bölümleri',
  'SponsorBlock': 'SponsorBlock',
  'Times submitted by YouTube viewers. Only a short hash of the video ID is sent.': 'YouTube izleyicilerinin girdiği süreler. Video kimliğinin yalnızca kısa bir özeti gönderilir.',
  'About SponsorBlock and its data': 'SponsorBlock ve verileri hakkında',
  'Lists and codes from others': 'Listeler ve kodlar',
  'Add the address of a skip list, or paste a code someone shared for a video. Lists update once a day.': 'Bir listenin adresini ya da birinin bir video için paylaştığı kodu ekle. Listeler günde bir güncellenir.',
  'Address or code': 'Adres ya da kod', 'https://… or skiplazier:…': 'https://… ya da skiplazier:…',
  '{n} videos, updated {date}': '{n} video, güncelleme: {date}',
  '{name} added. Videos: {n}.': '{name} eklendi. Video sayısı: {n}.',
  'Added skips for {name}.': 'Eklendi: {name}.', 'one video': 'bir video', 'Not added.': 'Eklenmedi.',
  'Enter the full address of a list, starting with https://': 'Listenin https:// ile başlayan tam adresini gir.',
  'The address has to start with https://': 'Adres https:// ile başlamalı.',
  'The list is larger than 2 MB.': 'Liste 2 MB\'tan büyük.',
  'There is no skip list at this address.': 'Bu adreste bir atlama listesi yok.',
  'There are no skips in this list.': 'Bu listede atlanacak yer yok.',
  'This code is incomplete or damaged.': 'Bu kod eksik ya da bozuk.',
  'On the video': 'Video üzerinde', 'Messages': 'Mesajlar', 'Marks': 'İşaretler',
  'Messages and buttons': 'Mesajlar ve düğmeler',
  'Undo after a skip, and questions before one': 'Atladıktan sonra geri alma, atlamadan önce soru',
  'Marks on the progress bar': 'İlerleme çubuğunda işaretler',
  'Shows where the parts to skip are': 'Atlanacak yerleri gösterir',
  'Saved videos': 'Kayıtlı videolar', 'Import…': 'İçe aktar…', 'Export all': 'Hepsini dışa aktar',
  'Saved parts removed.': 'Kayıtlar kaldırıldı.', 'Saved parts exported.': 'Kayıtlar dışa aktarıldı.',
  'Videos you add skips to, scan or import are listed here.': 'Yer eklediğin, taradığın ya da içe aktardığın videolar burada listelenir.',
  'The file could not be imported.': 'Dosya içe aktarılamadı.', 'Export failed.': 'Dışa aktarılamadı.',
  'Videos imported: {n}.': 'İçe aktarılan video: {n}.', 'Left out: {n}.': 'Alınmayan: {n}.',

  // Scan
  'Scan with AI': 'YZ ile tara', 'Scanning…': 'Taranıyor…',
  'Add an API key first, or choose a model on your computer.': 'Önce bir API anahtarı ekle ya da bilgisayarındaki bir modeli seç.',
  'Add an API key in Settings first.': 'Önce Ayarlar\'dan bir API anahtarı ekle.',
  'This can take a minute. The picture may jump while it is being read.': 'Bir dakika sürebilir. Bu sırada görüntü ileri geri atlayabilir.',
  'Scan finished: nothing to skip in this video.': 'Tarama bitti: bu videoda atlanacak yer yok.',
  'The scan found {parts}.': 'Tarama {parts} buldu.',
  'They are guesses from the title, so you will be asked before each one.': 'Bunlar başlığa dayalı tahminler, o yüzden her birinden önce sorulacak.',
  'The scan failed.': 'Tarama başarısız oldu.', 'The extension did not answer.': 'Eklenti yanıt vermedi.',
  'All AI scans of this month are used.': 'Bu ayın taramaları bitti.',

  // Sources of a part
  'Bundled': 'Hazır', 'Chapter title': 'Bölüm başlığı', 'Your rule here': 'Buradaki kuralın', 'List': 'Liste',
  'Added by you': 'Senin eklediğin', 'AI': 'Yapay zekâ', 'Imported': 'İçe aktarılan',
  'Paid promotion': 'Ücretli tanıtım', 'Self-promotion': 'Kendi tanıtımı',
  'Reminder to like or subscribe': 'Beğen ve abone ol hatırlatması',
  'Intro animation or pause': 'Açılış animasyonu ya da ara', 'End cards or credits': 'Bitiş kartları ya da jenerik',
  'Preview or recap': 'Ön izleme ya da özet', 'Off-topic part': 'Konu dışı bölüm', 'Part without music': 'Müziksiz bölüm',

  // On the video
  'Skipped {name} · {time}': '{name} atlandı · {time}',
  'Skip {name}?': '{name} atlansın mı?', 'Skip {name} again?': '{name} yine atlansın mı?',
  'Skip possible {name}?': 'Olası {name} atlansın mı?', 'Skip {time}': 'Atla ({time})',
  'Keep watching': 'İzlemeye devam et',
  'Hiding {name} · {time}': '{name} gizleniyor · {time}', 'Muted {name} · {time}': 'Ses kapalı: {name} · {time}',
  'Unmute': 'Sesi aç', 'Playing {name} at {rate}×': '{name} {rate}× oynuyor', 'Normal speed': 'Normal hız',
  'Part starts at {time}': 'Başlangıç: {time}', 'Play or jump to where it ends': 'Bittiği yere kadar izle ya da ilerlet',
  'Ends here': 'Burada bitiyor',
};

let language = 'en';

/** @param {'auto'|'en'|'tr'} choice */
export function setLanguage(choice) {
  const wanted = choice && choice !== 'auto' ? choice : globalThis.navigator?.language || 'en';
  language = wanted.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  t.language = language;
}

/** Translate a text and fill in its {placeholders}. */
export function t(text, values = {}) {
  const translated = (language === 'tr' && TURKISH[text]) || text;
  return translated.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}
t.language = language;

/** Translate the texts and labels of the current HTML page. */
export function translatePage() {
  document.documentElement.lang = language;
  if (language === 'en') return;
  const translate = (text) => t(text.replace(/\s+/g, ' ').trim());
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.data.trim() && node.parentElement.tagName !== 'SCRIPT') node.data = translate(node.data);
  }
  for (const name of ['aria-label', 'placeholder', 'title']) {
    for (const el of document.querySelectorAll(`[${name}]`)) el.setAttribute(name, translate(el.getAttribute(name)));
  }
}

/** Format a length of time, e.g. "2h 5m", "14m 32s" or "45s". */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const units = h > 0 ? [[h, '{n}h'], [m, '{n}m']] : m > 0 ? [[m, '{n}m'], [s, '{n}s']] : [[s, '{n}s']];
  return units.filter(([n], i) => i === 0 || n).map(([n, unit]) => t(unit, { n })).join(' ');
}
