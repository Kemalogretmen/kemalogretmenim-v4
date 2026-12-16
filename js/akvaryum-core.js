(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./akvaryum-sounds.js'),require('./akvaryum-cosmetics.js'),require('./akvaryum-newspaper.js'),require('./akvaryum-reef.js'));
  else root.AquariumCore = factory(root.AquariumSounds,root.AquariumCosmetics,root.AquariumNewspaper,root.AquariumReef);
})(typeof window === 'object' ? window : this, function (Sounds, Cosmetics, Newspaper, Reef) {
  'use strict';
  const SPECIES = [
    { id: 'clown', name: 'Palyaço balığı', file: 'palyaco-baligi.png', detail: 'Mercan resiflerinin turuncu sakini', size: 112 },
    { id: 'tang', name: 'Mavi cerrah', file: 'mavi-cerrah.png', detail: 'Masmavi gövdesi, sarı kuyruğuyla', size: 125 },
    { id: 'butterfly', name: 'Kelebek balığı', file: 'kelebek-baligi.png', detail: 'İnce burnu ve zarif çizgileriyle', size: 118 },
    { id: 'turtle', name: 'Deniz kaplumbağası', file: 'deniz-kaplumbagasi.png', detail: 'Okyanusun sakin gezgini', size: 156 },
    { id: 'ray', name: 'Vatoz', file: 'vatoz.png', detail: 'Suyun içinde süzülerek yol alır', size: 164 },
    { id: 'seahorse', name: 'Denizatı', file: 'denizati.png', detail: 'Kıvrık kuyruğuyla minik bir keşifçi', size: 94 },
    { id: 'yellowtang', name: 'Sarı cerrah', file: 'sari-cerrah.png', detail: 'Güneş sarısı, zarif bir resif balığı', size: 119 },
    { id: 'angelfish', name: 'İmparator melek', file: 'imparator-melek.png', detail: 'Mavi ve sarı çizgileriyle göz alıcı', size: 131 },
    { id: 'mandarin', name: 'Mandarin balığı', file: 'mandarin-baligi.png', detail: 'Turkuaz ve turuncu desenlerle', size: 112 },
    { id: 'lionfish', name: 'Aslan balığı', file: 'aslan-baligi.png', detail: 'Yelpaze gibi açılan yüzgeçleriyle', size: 140 },
    { id: 'puffer', name: 'Balon balığı', file: 'balon-baligi.png', detail: 'Benekli gövdesi ve minik yüzgeçleriyle', size: 117 },
    { id: 'gramma', name: 'Kraliyet gramma', file: 'kraliyet-gramma.png', detail: 'Mor ve sarının küçük buluşması', size: 110 },
    { id: 'firefish', name: 'Ateş balığı', file: 'ates-baligi.png', detail: 'İnce gövdesi ve turuncu kuyruğuyla', size: 112 },
    { id: 'triggerfish', name: 'Tetik balığı', file: 'tetik-baligi.png', detail: 'İri beyaz benekli bir resif sakini', size: 130 },
    { id: 'octopus', name: 'Ahtapot', file: 'ahtapot.png', detail: 'Sekiz kollu, meraklı bir deniz dostu', size: 140 },
    { id: 'jellyfish', name: 'Denizanası', file: 'denizanasi.png', detail: 'İncecik dokunaçlarıyla süzülür', size: 115 },
    { id: 'shark', name: 'Resif köpekbalığı', file: 'resif-kopekbaligi.png', detail: 'Güçlü kuyruğuyla açık suda yol alır', size: 172 },
    { id: 'dolphin', name: 'Yunus', file: 'yunus.png', detail: 'Okyanusların çevik yüzücüsü', size: 165 },
    {"id": "royalblue", "name": "Kraliyet melek balığı", "file": "kraliyet-melek.png", "detail": "Altın çizgiler ve lacivert yüzgeçler", "size": 125},
    {"id": "copperband", "name": "Bakır bantlı kelebek", "file": "bakir-kelebek.png", "detail": "Bakır şeritli, ince burunlu bir kelebek", "size": 125},
    {"id": "discus", "name": "Diskus", "file": "diskus.png", "detail": "Turkuaz gövdesinde kıvrımlı desenler", "size": 125},
    {"id": "betta", "name": "Beta balığı", "file": "beta.png", "detail": "Pembe ve mor yelpaze yüzgeçler", "size": 125},
    {"id": "goldfish", "name": "Japon balığı", "file": "japon.png", "detail": "Altın rengi, dalgalanan çift kuyruk", "size": 125},
    {"id": "guppy", "name": "Lepistes", "file": "lepistes.png", "detail": "Minik gövdesi ve renkli benekli kuyruğu", "size": 125},
    {"id": "neon", "name": "Neon tetra", "file": "neon.png", "detail": "Parlak mavi çizgisiyle küçük bir yüzücü", "size": 125},
    {"id": "cardinal", "name": "Banggai kardinal", "file": "kardinal.png", "detail": "Siyah şeritler, inci gibi beyaz benekler", "size": 125},
    {"id": "anthias", "name": "Pembe anthias", "file": "anthias.png", "detail": "Şeftali pembesi, zarif yüzgeçler", "size": 125},
    {"id": "goby", "name": "Sarı gobi", "file": "gobi.png", "detail": "Sapsarı, küçük bir resif sakini", "size": 125},
    {"id": "blenny", "name": "Kuyruk benekli bleni", "file": "bleni.png", "detail": "Turuncu yüzü ve kuyruk beneğiyle", "size": 125},
    {"id": "parrot", "name": "Papağan balığı", "file": "papagan.png", "detail": "Turkuaz pulları ve yuvarlak burnuyla", "size": 125},
    {"id": "wrasse", "name": "Gökkuşağı lapin", "file": "lapin.png", "detail": "Pembe, mavi ve turuncu renklerin buluşması", "size": 125},
    {"id": "moorish", "name": "Mağribi idol", "file": "magribi.png", "detail": "Uzun sırt yüzgeciyle zarif bir gezgin", "size": 125},
    {"id": "rabbit", "name": "Tavşan balığı", "file": "tavsan.png", "detail": "Sarı gövdesi ve siyah beyaz maskesiyle", "size": 125},
    {"id": "flame", "name": "Alev melek balığı", "file": "alev-melek.png", "detail": "Turuncu kırmızı, mavi uçlu yüzgeçler", "size": 125},
    { id: 'boxfish', name: 'Benekli kutu balığı', file: 'benekli-kutu-baligi.png', detail: 'Sarı gövdesi ve siyah benekleriyle', size: 108 },
    { id: 'bannerfish', name: 'Uzun yüzgeçli flama balığı', file: 'flama-baligi.png', detail: 'Siyah beyaz çizgiler ve zarif bir flama', size: 132 },
    { id: 'batfish', name: 'Yarasa balığı', file: 'yarasa-baligi.png', detail: 'Geniş yüzgeçleriyle sakin sakin süzülür', size: 135 },
    { id: 'cleanershrimp', name: 'Temizleyici karides', file: 'temizleyici-karides.png', detail: 'Mercan kırmızısı ve ince beyaz antenler', size: 118 },
    { id: 'hermitcrab', name: 'Münzevi yengeç', file: 'munzevi-yengec.png', detail: 'Sarmal kabuğunu yanında taşıyan minik gezgin', size: 112 },
    { id: 'cuttlefish', name: 'Mürekkep balığı', file: 'murekkep-baligi.png', detail: 'Dalgalı yüzgeçleri ve doğal desenleriyle', size: 140 },
    { id: 'swordfish', name: 'Kılıç balığı', file: 'kilic-baligi.png', detail: 'Gümüş gövdesi ve uzun kılıcıyla zarif yüzücü', size: 174 },
    { id: 'safiye', name: 'Safiye', file: 'safiye.png', detail: 'Gökkuşağı pulları ve doğal görünümlü şapkasıyla özgün dostumuz', size: 138 },
    { id: 'eel', name: 'Yılan balığı', file: 'yilan-baligi.png', detail: 'Uzun gövdesiyle kıvrılarak süzülür', size: 172 },
    { id: 'angler', name: 'Fener balığı', file: 'fener-baligi.png', detail: 'Minik ışığıyla derinlerin meraklı gezgini', size: 130 },
    { id: 'mantis', name: 'Mantis karidesi', file: 'mantis-karidesi.png', detail: 'Renkli zırhı ve meraklı gözleriyle', size: 140 },
    { id: 'crab', name: 'Yengeç', file: 'yengec.png', detail: 'Kumda yan yan yürüyen kabuklu dost', size: 130 },
    { id: 'lina', name: 'Lina Balığı', file: 'lina-baligi.png', detail: 'Turuncu pulları ve ipek gibi peçeli kuyruğuyla', size: 145 },
    { id: 'hammerhead', name: 'Çekiç başlı köpekbalığı', file: 'cekic-basli-kopekbaligi.png', detail: 'Güçlü kuyruğuyla yüzer, ödülde zarifçe süzülür', size: 174 },
    { id: 'axolotl', name: 'Aksolotl', file: 'aksolotl.png', detail: 'Pembe solungaçları kıpırdar, ödülde el sallar', size: 145 },
    { id: 'catfish', name: 'Yayın balığı', file: 'yayin-baligi.png', detail: 'Uzun bıyıklarıyla zemine yakın süzülür', size: 155 },
    { id: 'megalodon', name: 'Megalodon', file: 'megalodon.png', detail: 'Güçlü kuyruğuyla süzülür, sevinince ağzını açar', size: 172.2 },
    { id: 'seal', name: 'Fok', file: 'fok.png', detail: 'Yumuşak kavislerle suyun içinde süzülür', size: 161 },
    { id: 'penguin', name: 'Penguen', file: 'penguen.png', detail: 'Yüzgeçleriyle çevikçe yüzer', size: 148 },
    { id: 'mermaid', name: 'Deniz kızı', file: 'deniz-kizi.png', detail: 'Masal dostumuz sevinince el sallar ve öpücük gönderir', size: 184 },
    { id: 'piriltop', name: 'Pırıltop', file: 'piriltop.png', detail: 'Hayalî sedef balığı sevinince renkli parıltılar saçar', size: 138 },
    { id: 'blobfish', name: 'Damla balığı', file: 'damla-baligi.png', detail: 'Referans fotoğraftan esinlenen, yumuşak burunlu sakin dost', size: 143 },
    { id: 'cloudlet', name: 'Bulutçuk', file: 'bulutcuk.png', detail: 'Bulut yüzgeçli özgün masal balığı, sevinince baloncuklar çıkarır', size: 130 },
    { id: 'spongebob', name: 'SüngerBob', file: 'sungerbob.png', detail: 'Akvaryumun neşeli sünger dostu', size: 152, unlockAt: 100, category: 'character' },
    { id: 'patrick', name: 'Patrick', file: 'patrick.png', detail: 'Gülümseyen pembe denizyıldızı', size: 148, unlockAt: 100, category: 'character' },
    { id: 'mrkrabs', name: 'Bay Yengeç', file: 'bay-yengec.png', detail: 'Kıskaçlarıyla neşeyle selam verir', size: 150, unlockAt: 100, category: 'character' },
    { id: 'plankton', name: 'Plankton', file: 'plankton.svg', detail: 'Antenlerini oynatır, sevinince küçük bir zafer dansı yapar', size: 110, unlockAt: 100, category: 'character' },
    { id: 'gary', name: 'Gary · Salyangoz', file: 'gary.svg', detail: 'Kabuklu dostumuz gözlerini uzatıp baloncuklarla selam verir', size: 136, unlockAt: 100, category: 'character' },
    { id: 'squidward', name: 'Squidward', file: 'squidward.svg', detail: 'Kollarını ve ayaklarını oynatır, sevinince zarifçe dans eder', size: 152, unlockAt: 100, category: 'character' },
    { id: 'sandy', name: 'Sandy', file: 'sandy.svg', detail: 'Kasklı sincap dostumuz sevinince zıplar ve el sallar', size: 154, unlockAt: 100, category: 'character' },
    { id: 'captainotter', name: 'Kaptan Köpük', file: 'kaptan-kopuk.png', detail: 'Özgün deniz samuru kaptanımız sevinince patilerini çırpar', size: 151, unlockAt: 100, category: 'character' },
    { id: 'coralchef', name: 'Mercan Şef', file: 'mercan-sef.png', detail: 'Özgün ahtapot şefimiz kollarıyla neşeli bir dans yapar', size: 148, unlockAt: 100, category: 'character' },
    { id: 'pearljelly', name: 'İnci Perisi', file: 'inci-perisi.png', detail: 'Özgün denizanası dostumuz sevinince inci gibi ışıldar', size: 139, unlockAt: 100, category: 'character' },
    { id: 'odin', name: 'Odin', file: 'odin.svg', detail: 'Altın kıvırcık yelesi ve yelpaze kuyruğuyla sevimli masal balığı', size: 150 }
  ];
  const THEMES = [
    { id: 'reef', name: 'Mercan resifi', file: 'mercan-resifi.jpg', description: 'Güneşli, turkuaz bir dünya' },
    { id: 'kelp', name: 'Yosun ormanı', file: 'yosun-ormani.jpg', description: 'Yeşilin içinde sakin bir yolculuk' },
    { id: 'grotto', name: 'Mavi mağara', file: 'mavi-magara.jpg', description: 'Derin mavinin büyüsü' },
    { id: 'coral-island', name: 'Mercan Adası', file: 'mercan-adasi.jpg', description: 'Renkli mercanların arasından yükselen baloncuklar', bubbleSources: [16, 84] },
    { id: 'lagoon', name: 'Sakin Lagün', file: 'sakin-lagun.jpg', description: 'Aydınlık kumlar ve duru turkuaz su' },
    { id: 'stone-arches', name: 'Taş Kemerler', file: 'tas-kemerler.jpg', description: 'Doğal taş kemerlerin arasında huzurlu bir keşif' },
    { id: 'republic-day', name: '29 Ekim · Cumhuriyet Akvaryumu', file: 'cumhuriyet-29-ekim.jpg', description: 'En arkada ay yıldız, mercanlarda kırmızı ve beyaz', seasonal: true, music: 'izmir' },
    { id: 'new-year', name: 'Yeni Yıl Akvaryumu', file: 'yeni-yil-akvaryumu.jpg', description: 'Dengeli süsler, hafif kar ve üç boyutlu kardan adam', seasonal: true, music: 'jingle' }
  ];
  const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'aq-' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  // Local calendar days, deliberately not UTC: a late evening lesson stays on its own day.
  const dayKey = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const clean = (v, max = 80) => String(v || '').trim().slice(0, max);
  const species = id => SPECIES.find(s => s.id === id) || SPECIES[0];
  const validPoints = value => Number.isInteger(value) && value >= 1 && value <= 1000;
  const validScore = value => typeof value==='number' && validPoints(Math.abs(value));
  const taskPoints = task => task.points === undefined ? 1 : task.points;
  const MAX_BEHAVIORS = 100;
  const SPECIES_CATALOG_VERSION = 8;
  const MAX_DAILY_TASKS = 2000;
  function newClass(name = 'Sınıfım') {
    return { id: uid(), name: clean(name), theme: 'reef', seasonStartedOn: dayKey(), seasons: [], familyCustomization:false, customization:Cosmetics.config(), students: [], tasks: ['Kitabımı okudum', 'Ödevimi tamamladım', 'Sorumluluğumu yerine getirdim'].map(title => ({ id: uid(), title, icon: '', points: 1 })) };
  }
  function newStudent(name, kind = 'clown') {
    const chosen=species(kind).unlockAt ? 'clown' : species(kind).id;
    return { id: uid(), name: clean(name), species: chosen, speciesCatalogVersion:SPECIES_CATALOG_VERSION, characterUnlocked:false, cosmetics:Cosmetics.normalize(null,chosen), createdAt: Date.now(), days: {}, feeds: [] };
  }
  function charactersUnlocked(student){return !!student && (student.characterUnlocked===true || earned(student)>=100);}
  function unlockCharacters(student){if(charactersUnlocked(student))student.characterUnlocked=true;}
  function canSelectSpecies(student,id){const kind=SPECIES.find(s=>s.id===id);return !!kind&&(!kind.unlockAt||charactersUnlocked(student));}
  function selectSpecies(student,id){
    if(!student||!canSelectSpecies(student,id))return false;
    unlockCharacters(student);student.species=id;student.speciesCatalogVersion=SPECIES_CATALOG_VERSION;student.cosmetics=Cosmetics.normalize(student.cosmetics,id);return true;
  }
  function validBirthday(value) {
    return !!(value && Number.isInteger(value.month) && value.month>=1 && value.month<=12 &&
      Number.isInteger(value.day) && value.day>=1 && value.day<=[31,29,31,30,31,30,31,31,30,31,30,31][value.month-1]);
  }
  function isBirthday(student, date = new Date()) {
    return !!(validBirthday(student.birthday) && student.birthday.month===date.getMonth()+1 && student.birthday.day===date.getDate());
  }
  const validAgendaStudentId = value => typeof value==='string' && /^[\w-]{1,90}$/.test(value) && !['__proto__','constructor','prototype'].includes(value);
  function removeClass(state,id) {
    if(!state.classes.some(c=>c.id===id)) return false;
    state.classes=state.classes.filter(c=>c.id!==id);
    if(!state.classes.length) state.classes.push(newClass());
    if(state.activeClassId===id) state.activeClassId=state.classes[0].id;
    return true;
  }
  function waterSettings(raw = {}) {
    const level=(value,max)=>Number.isFinite(value)?Math.round(Math.max(50,Math.min(max,value))/5)*5:100;
    return {bubbleAmount:level(raw?.bubbleAmount,150),lightStrength:level(raw?.lightStrength,125),waveStrength:level(raw?.waveStrength,150)};
  }
  function settingsOf(raw = {}) {
    return { names: raw?.names !== false, motion: raw?.motion !== false, lightMotion: raw?.lightMotion !== false, waterWaves: raw?.waterWaves === true, points: raw?.points === true, classPoints: raw?.classPoints === true,
      ...waterSettings(raw),teacherEncouragement:raw?.teacherEncouragement === true,rewardMotion:raw?.rewardMotion !== false,
      teacherPraise:raw?.teacherPraise !== false,teacherPicker:raw?.teacherPicker !== false,teacherGoal:raw?.teacherGoal !== false,teacherGlow:raw?.teacherGlow !== false,
      hungerText: raw?.hungerText === true, chat: raw?.chat !== false, feedSound: raw?.feedSound !== false, pickerSound: raw?.pickerSound !== false,
      timerSound: raw?.timerSound !== false, timerVolume: Number.isFinite(raw?.timerVolume) ? Math.max(0,Math.min(1,raw.timerVolume)) : .65,
      sound: Sounds.has(raw?.sound) ? raw.sound : 'off',
      mix: Sounds.normalizeMix(Array.isArray(raw?.mix) ? raw.mix : (Sounds.has(raw?.sound) ? [{id:raw.sound,volume:1}] : [])),
      favorites: Sounds.favorites(raw?.favorites),
      volume: Number.isFinite(raw?.volume) ? Math.max(0, Math.min(1, raw.volume)) : .3 };
  }
  function initialState() {
    const classroom = newClass();
    return { version: 1, activeClassId: classroom.id, classes: [classroom], settings: settingsOf() };
  }
  function ensureDay(student, classroom, date = dayKey()) {
    if (!student.days[date]) student.days[date] = { absent: false, tasks: classroom.tasks.filter(t => taskPoints(t)>0).map(t => ({ id: t.id, title: t.title, icon: taskIcon(t.icon), points: taskPoints(t), status: 'pending' })) };
    return student.days[date];
  }
  // Attendance blocks new rewards; it never revokes already awarded points.
  function earned(student) {
    return Math.max(0, Object.values(student.days).reduce((n, d) => n + d.tasks.reduce((sum, t) => sum + (t.status === 'done' ? taskPoints(t) : 0), 0), 0));
  }
  function dailyChampions(classroom,date=dayKey()) {
    let points=0;const ids=[];
    for(const s of classroom.students){
      const daily=(s.days[date]?.tasks||[]).reduce((sum,t)=>sum+(t.status==='done'?taskPoints(t):0),0);
      if(daily>points){points=daily;ids.length=0;ids.push(s.id);}else if(daily===points&&daily>0)ids.push(s.id);
    }
    return {points,ids};
  }
  const completedCount = student => Object.values(student.days).reduce((n, d) => n + d.tasks.filter(t => t.status === 'done' && taskPoints(t)>0).length, 0);
  const balance = student => Math.max(0, completedCount(student) - student.feeds.filter(f => !f.creditReversed).length);
  const TASK_ICON_GROUPS=Object.freeze([
    {id:'featured',label:'Öne çıkanlar',icons:['⭐','📖','✏️','💙','🌿','🤝','🎯','🏆','🧠','🎨','🎵','🧹','🧩','💡','🙋','🕊️','🌍','🌟','😊','💪','📝','🔬','⚽','🎒']},
    {id:'learning',label:'Dersler ve öğrenme',icons:['📚','📕','📗','📘','📙','📓','📒','🔤','🔢','➕','➖','✖️','➗','📐','📏','🧮','🔎','💻','🗣️','👂','✍️','🎓']},
    {id:'kindness',label:'Arkadaşlık ve duygular',icons:['💛','💚','💜','🧡','❤️','🤗','👋','🙌','👏','🙏','🌸','🌻','🫶','🙂','😄','🥰','🧘','🫧']},
    {id:'responsibility',label:'Sorumluluk ve düzen',icons:['✅','☑️','📅','⏰','🕒','🗂️','📌','📎','🗑️','♻️','🧽','🧼','🪥','🛏️','👕','👟','🚪','🔑']},
    {id:'health',label:'Sağlık, beslenme ve spor',icons:['🍎','🍐','🍌','🍊','🍓','🥕','🥦','🥗','🍽️','🥛','💧','🚰','🏃','🚶','🚴','🏀','🏐','🏊','🤸','🛝']},
    {id:'nature',label:'Doğa, canlılar ve keşif',icons:['🌱','🌳','🌲','🍀','🌷','🌼','☀️','🌤️','🌧️','🌈','🐠','🐟','🐬','🐢','🦋','🐝','🐞','🐚','🌊','🚀','🪐','🔭']},
    {id:'creativity',label:'Sanat, müzik ve kutlama',icons:['🖌️','🖍️','✂️','🧵','🪁','🧸','🎭','🎤','🎹','🎸','🥁','🎺','🎻','🎶','💃','🕺','🎈','🎉','🎊','🏅','🥇','💎']}
  ].map(group=>Object.freeze({...group,icons:Object.freeze(group.icons)})));
  const TASK_ICONS=Object.freeze([...new Set(TASK_ICON_GROUPS.flatMap(group=>group.icons))]);
  const taskIcon = value => typeof value === 'string' && value.trim().length <= 16 && !/[<>\x00-\x1f]/.test(value) ? value.trim() : '';
  function updateTask(classroom, taskId, values, date = dayKey()) {
    const task = classroom.tasks.find(t => t.id === taskId), title = clean(values.title,120);
    if (!task || !title || !validScore(values.points)) return false;
    Object.assign(task,{title,points:values.points,icon:taskIcon(values.icon)});
    classroom.students.forEach(s => {
      const day=s.days[date];if(!day)return;
      if(task.points<0)day.tasks=day.tasks.filter(t=>t.id!==taskId || t.status==='done');
      else day.tasks.filter(t=>t.id===taskId && t.status!=='done').forEach(t=>Object.assign(t,{title,points:task.points,icon:task.icon}));
    });
    return true;
  }
  function updateTaskPoints(classroom, taskId, points, date = dayKey()) {
    const task = classroom.tasks.find(t => t.id === taskId);
    if (!task || !validPoints(points)) return false;
    task.points = points;
    // Awarded scores and older days are immutable when editing the template.
    classroom.students.forEach(s => {
      const pending = s.days[date]?.tasks.find(t => t.id === taskId && t.status !== 'done');
      if (pending) pending.points = points;
    });
    return true;
  }
  function setTask(student, date, taskId, status) {
    const day = student.days[date];
    if (!day || day.absent || !['pending', 'done', 'missed'].includes(status)) return false;
    const task = day.tasks.find(t => t.id === taskId) || day.tasks.find(t=>t.sourceId===taskId);
    if (!task || taskPoints(task)<0) return false;
    unlockCharacters(student);task.status = status;unlockCharacters(student);
    return true;
  }
  function feed(student, date = dayKey()) {
    if (student.days[date]?.absent || !balance(student)) return false;
    student.feeds.push({ id:uid(), day: date, at: Date.now() });
    return true;
  }
  function completeAndFeed(student, date, taskId) {
    const task = student.days[date]?.tasks.find(t => t.id === taskId);
    if (!task || task.status === 'done' || !validPoints(taskPoints(task)) || !setTask(student, date, taskId, 'done')) return null;
    return { points: taskPoints(task), fed: feed(student, date) };
  }
  // Keep one choice per behavior; each additional award is its own history entry.
  function behaviorChoices(student, classroom, date) {
    const day = student.days[date];
    if (!day) return [];
    const choices=new Map();
    for(const t of day.tasks){const id=t.sourceId||t.id;if(!choices.has(id)||!t.sourceId)choices.set(id,{...t,id,status:t.sourceId?'done':t.status});}
    const originals=[...choices.values()];
    return [...originals, ...classroom.tasks.filter(t => !originals.some(o => o.id === t.id))].map(t => {
      const current = classroom.tasks.find(template => template.id === t.id);
      const points = t.status && t.status !== 'done' ? taskPoints(t) : taskPoints(current || t);
      const count = day.tasks.filter(entry => (entry.sourceId || entry.id) === t.id && entry.status === 'done').length;
      return {...t, title:current?.title || t.title, icon:current?.icon || t.icon || '', points, count};
    });
  }
  function awardBehavior(student, classroom, date, taskId) {
    const day = student.days[date];
    if (!day || day.absent || day.tasks.length >= MAX_DAILY_TASKS || student.feeds.length >= 80000) return null;
    const choice = behaviorChoices(student, classroom, date).find(t => t.id === taskId);
    if (!choice || !validScore(choice.points)) return null;
    unlockCharacters(student);
    const progressBefore=goalProgress(classroom);
    const wasComplete=progressBefore?.complete===true,reefBefore=progressBefore?.points||0;
    const original = day.tasks.find(t => t.id === taskId) || day.tasks.find(t=>t.sourceId===taskId&&t.status!=='done');
    if (choice.points<0) {
      const points=-Math.min(earned(student),Math.abs(choice.points));
      if(!points) return null;
      day.tasks.push({id:uid(),sourceId:taskId,title:choice.title,icon:taskIcon(choice.icon),points,status:'done',awardedAt:Date.now()});
      return {points,fed:false};
    }
    if (original && original.status !== 'done' && (!original.sourceId || taskPoints(original)===choice.points)) {
      if(original.sourceId)Object.assign(original,{title:choice.title,icon:taskIcon(choice.icon),points:choice.points});
      const result=completeAndFeed(student,date,original.id);
      // The template is a choice; an actual reward needs its own identity even
      // on the first use, so concurrent devices never edit the same award.
      if(result){original.id=uid();original.sourceId=taskId;original.awardedAt=Date.now();unlockCustomization(classroom,wasComplete);updateReefCollection(classroom,reefBefore);unlockCharacters(student);}
      return result;
    }
    const entry = {id:uid(), sourceId:taskId, title:choice.title, icon:taskIcon(choice.icon), points:choice.points, status:'done', awardedAt:Date.now()};
    day.tasks.push(entry);
    unlockCustomization(classroom,wasComplete);updateReefCollection(classroom,reefBefore);
    unlockCharacters(student);
    return {points:entry.points, fed:feed(student, date)};
  }
  // A correction reverses credit, not the historical fact that a fish was fed.
  function correctAward(student, date, taskId, remove = false) {
    const day = student.days[date], task = day?.tasks.find(t => t.id === taskId) || day?.tasks.find(t=>t.sourceId===taskId);
    if (!task || (!remove && task.status !== 'done')) return false;
    unlockCharacters(student);
    if (task.status === 'done' && taskPoints(task)>0 && balance(student) === 0) {
      const consumed = [...student.feeds].reverse().find(f => !f.creditReversed);
      if (consumed) consumed.creditReversed = true;
    }
    if (remove) day.tasks = day.tasks.filter(t => t !== task);
    else task.status = 'pending';
    return true;
  }
  const defaultThresholds = () => Array.from({length:10}, (_,i) => (i+1)*10);
  const validThresholds = values => Array.isArray(values) && values.length === 10 && values.every((n,i) => Number.isInteger(n) && n > 0 && n <= 1000000 && (!i || n > values[i-1]));
  function growth(student, classroom) {
    if (!classroom.growth?.enabled) return {stage:10, scale:1, egg:false, trophy:false, next:null};
    const points = earned(student), thresholds = classroom.growth.thresholds;
    const stage = thresholds.filter(n => points >= n).length;
    return {stage, scale:stage ? Math.pow(1.1,stage-10) : .5, egg:stage===0, trophy:stage===10, next:thresholds[stage] ?? null};
  }
  // Bulk behavior entries use the same per-student rules as a fish click.
  function rewardGroup(classroom, date, taskId, studentIds) {
    if(!classroom.tasks.some(t=>t.id===taskId && validScore(taskPoints(t)))) return [];
    const chosen = new Set(studentIds);
    return classroom.students.filter(s => chosen.has(s.id)).flatMap(s => {
      const result = awardBehavior(s, classroom, date, taskId);
      return result ? [{ id: s.id, ...result }] : [];
    });
  }
  const validGoalTarget = value => Number.isInteger(value) && value >= 1 && value <= 1000000;
  function startGoal(classroom, title, target) {
    if (!clean(title,120) || !validGoalTarget(target)) return false;
    classroom.goal = {title:clean(title,120),target,enabled:true,startedOn:dayKey(),
      baseline: Object.fromEntries(classroom.students.map(s => [s.id,earned(s)]))};
    return true;
  }
  function goalProgress(classroom) {
    const goal = classroom.goal;
    if (!goal) return null;
    const offset=goal.reefId?(goal.reefOffset||0):0;
    const points = goal.reefId&&!goal.enabled ? offset : offset+classroom.students.reduce((sum,s) => sum + Math.max(0,earned(s)-(Object.hasOwn(goal.baseline,s.id) ? goal.baseline[s.id] : 0)),0);
    return {points,target:goal.target,percent:Math.min(100,Math.floor(points/goal.target*100)),complete:points>=goal.target};
  }
  function startReefGoal(classroom,title,thresholds,options={}) {
    if(!clean(title,120)||!Reef.validThresholds(thresholds))return false;
    const prior=classroom.reefCollection,active=Reef.linked(classroom),current=active?(goalProgress(classroom)?.points||0):0;
    if(prior)for(let i=0;i<4;i++){
      if(prior.earned[Reef.PARTS[i].id]&&thresholds[i]!==prior.thresholds[i])return false;
      if(!prior.earned[Reef.PARTS[i].id]&&thresholds[i]!==prior.thresholds[i]&&thresholds[i]<=current)return false;
    }
    const collection={version:1,id:prior?.id||uid(),thresholds:[...thresholds],earned:prior?{...prior.earned}:{},visible:options.visible!==false,side:options.side==='right'?'right':'left',size:options.size==='small'?'small':'medium'};
    const enabled=options.enabled!==false,wasEnabled=active&&classroom.goal.enabled;
    if(!active)startGoal(classroom,title,thresholds[3]);else Object.assign(classroom.goal,{title:clean(title,120),target:thresholds[3]});
    classroom.reefCollection=collection;
    classroom.goal.reefId=collection.id;
    classroom.goal.enabled=enabled;
    if(!active||enabled!==wasEnabled){
      const checkpoint=thresholds[Reef.stage(prior)-1]||0;
      classroom.goal.reefOffset=Math.min(1000000,active?current:checkpoint);
      classroom.goal.baseline=Object.fromEntries(classroom.students.map(s=>[s.id,earned(s)]));
    }
    return true;
  }
  function updateReefCollection(classroom,previousPoints,now=Date.now()) {
    const p=goalProgress(classroom);if(!p||p.points<=previousPoints)return [];
    return Reef.award(classroom,p.points,{now,on:dayKey(new Date(now))});
  }
  function unlockCustomization(classroom,wasComplete) {
    if(!wasComplete && classroom.goal?.enabled && goalProgress(classroom)?.complete)classroom.customization={...Cosmetics.config(classroom.customization),collectionUnlocked:true};
  }
  function startNewSeason(classroom, date = dayKey(), now = Date.now()) {
    if (!classroom || !Array.isArray(classroom.students) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    if ((classroom.seasons || []).length >= 20) return null;
    const students = classroom.students.map(student => ({
      id: student.id, name: student.name, species: species(student.species).id,
      points: earned(student), feeds: student.feeds.filter(feed => !feed.creditReversed).length,
    }));
    const awards = [];
    for (const student of classroom.students) for (const [day, record] of Object.entries(student.days)) {
      for (const task of record.tasks) {
        if (awards.length >= 30000) return null;
        awards.push({ id: uid(), studentId: student.id, name: student.name, date: day, title: clean(task.title, 120), icon: taskIcon(task.icon), points: taskPoints(task), status: task.status, absent: record.absent === true, awardedAt: task.awardedAt || 0 });
      }
    }
    const season = { id: uid(), label: 'Sezon ' + ((classroom.seasons || []).length + 1), startedOn: classroom.seasonStartedOn || date, endedOn: date, students, awards };
    // Construct the archive first; only clear active score history after it is complete.
    const reefCarry=Reef.linked(classroom)?Math.min(1000000,goalProgress(classroom).points):null;
    classroom.seasons = [...(classroom.seasons || []), season];
    classroom.seasonStartedOn = date;
    classroom.students.forEach(student => { unlockCharacters(student);student.days = {}; student.feeds = []; student.createdAt = now; });
    if(reefCarry!==null){classroom.goal.reefOffset=reefCarry;classroom.goal.baseline=Object.fromEntries(classroom.students.map(s=>[s.id,0]));}
    return season;
  }
  function validateGoal(raw) {
    if (!raw || typeof raw.title !== 'string' || !clean(raw.title,120) || !validGoalTarget(raw.target) ||
      typeof raw.enabled !== 'boolean' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.startedOn) ||
      !raw.baseline || typeof raw.baseline !== 'object' || Array.isArray(raw.baseline) || Object.keys(raw.baseline).length>60) throw new Error('Ortak hedef kaydı geçersiz.');
    const baseline={};
    for(const [id,points] of Object.entries(raw.baseline)) {
      if(!/^[\w-]{1,90}$/.test(id) || ['__proto__','constructor','prototype'].includes(id) || !Number.isSafeInteger(points) || points<0 || points>80000000) throw new Error('Ortak hedef başlangıç puanı geçersiz.');
      baseline[id]=points;
    }
    const goal={title:clean(raw.title,120),target:raw.target,enabled:raw.enabled,startedOn:raw.startedOn,baseline};
    if(raw.reefId!==undefined){if(typeof raw.reefId!=='string'||!/^[-\w]{1,90}$/.test(raw.reefId)||!Number.isInteger(raw.reefOffset)||raw.reefOffset<0||raw.reefOffset>1000000)throw Error('Resif hedefi başlangıç kaydı geçersiz.');goal.reefId=raw.reefId;goal.reefOffset=raw.reefOffset;}
    return goal;
  }
  function hungerDays(student, now = Date.now()) {
    const latest = student.feeds.reduce((at, f) => Math.max(at, f.at), 0);
    // Legacy records have no creation timestamp; the first recorded day is the known baseline.
    const firstDay = Object.keys(student.days).sort()[0];
    const since = latest || student.createdAt || (firstDay ? new Date(firstDay + 'T00:00:00').getTime() : now);
    return Math.max(0, Math.floor((now - since) / 86400000));
  }
  function mood(student, date = dayKey()) {
    const day = student.days[date];
    if (day?.absent) return { id: 'resting', label: 'Dinleniyor', symbol: '☾', speed: 0, note: 'Bugün izinli. Balığı tabanda dinleniyor; kazanılmış puanları ve büyümesi korunuyor.' };
    if (hungerDays(student)>=2) return {id:'hungry',label:'Yem bekliyor',symbol:'',speed:0,note:'İki gündür beslenmedi. Yeniden beslendiğinde yüzmeye başlayacak.'};
    if (day?.tasks.some(t => t.status === 'missed')) return { id: 'sad', label: 'Biraz üzgün', symbol: '◡', speed: 0.3, note: 'Eksik görevini tamamlayınca yeniden canlanacak.' };
    if (student.feeds.some(f => f.day === date)) return { id: 'happy', label: 'Çok mutlu', symbol: '♡', speed: 1.1, note: 'Yemini yedi, keyifle yüzüyor!' };
    if (day?.tasks.some(t => t.status === 'done' && taskPoints(t)>0)) return { id: 'ready', label: 'Yemini bekliyor', symbol: '✦', speed: 0.7, note: 'Tamamlanan görevlerden kazandığın yemle besleyebilirsin.' };
    const previous = Object.keys(student.days).filter(d => d < date && !student.days[d].absent).sort().pop();
    if (previous && student.days[previous].tasks.some(t => taskPoints(t)>0 && t.status !== 'done')) return { id: 'sad', label: 'Biraz üzgün', symbol: '◡', speed: 0.3, note: 'Önceki görev günü eksik kalmış. Bugün yeni bir başlangıç!' };
    return { id: 'calm', label: 'Sakin', symbol: '≈', speed: 0.6, note: 'Görevlerini tamamla, yem kazan ve deniz dostunu besle.' };
  }
  // Strictly rebuild imported data; never merge untrusted object keys into application objects.
  function validate(raw) {
    if (!raw || raw.version !== 1 || !Array.isArray(raw.classes) || !raw.classes.length || raw.classes.length > 30) throw new Error('Geçerli bir akvaryum yedeği seçin.');
    const ids = new Set();
    const identifier = value => {
      if (typeof value !== 'string' || !/^[\w-]{1,90}$/.test(value) || ['__proto__', 'constructor', 'prototype'].includes(value) || ids.has(value)) throw new Error('Yedekte geçersiz veya tekrarlanan bir kayıt var.');
      ids.add(value); return value;
    };
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const classes = raw.classes.map(c => {
      if (!c || !clean(c.name) || !Array.isArray(c.students) || c.students.length > 60 || !Array.isArray(c.tasks) || c.tasks.length > MAX_BEHAVIORS) throw new Error('Sınıf kaydı geçersiz (en fazla 60 öğrenci, '+MAX_BEHAVIORS+' davranış).');
      const cls = { id: identifier(c.id), name: clean(c.name), theme: THEMES.some(t => t.id === c.theme) ? c.theme : 'reef', tasks: c.tasks.map(t => {
        if (!t || !clean(t.title, 120)) throw new Error('Görev başlığı eksik.');
        if (!validScore(taskPoints(t))) throw new Error('Davranış puanı büyüklüğü 1–1000 arasında tam sayı olmalıdır.');
        return { id: identifier(t.id), title: clean(t.title, 120), icon: taskIcon(t.icon), points: taskPoints(t) };
      }), students: [] };
      if(validAgendaStudentId(c.agendaClassId))cls.agendaClassId=c.agendaClassId;
      cls.students = c.students.map(s => {
        if (!s || !clean(s.name) || !s.days || typeof s.days !== 'object' || Array.isArray(s.days) || Object.keys(s.days).length > 4000 || !Array.isArray(s.feeds) || s.feeds.length > 80000) throw new Error('Öğrenci kaydı geçersiz.');
        const student = { id: identifier(s.id), name: clean(s.name), species: species(s.species).id, cosmetics:Cosmetics.normalize(s.cosmetics,s.species), days: {}, feeds: [] };
        if([2,3,4,5,6,7,SPECIES_CATALOG_VERSION].includes(s.speciesCatalogVersion))student.speciesCatalogVersion=s.speciesCatalogVersion;
        if(s.agendaStudentId===null || validAgendaStudentId(s.agendaStudentId))student.agendaStudentId=s.agendaStudentId;
        if(s.birthday != null) {
          if(!validBirthday(s.birthday)) throw new Error('Doğum günü için geçerli bir gün ve ay girin.');
          student.birthday={day:s.birthday.day,month:s.birthday.month};
        }
        if (s.createdAt !== undefined) {
          if (!Number.isFinite(s.createdAt) || s.createdAt < 0) throw new Error('Öğrenci kayıt tarihi geçersiz.');
          student.createdAt = s.createdAt;
        }
        for (const [date, d] of Object.entries(s.days)) {
          if (!datePattern.test(date) || !d || !Array.isArray(d.tasks) || d.tasks.length > MAX_DAILY_TASKS) throw new Error('Görev geçmişi geçersiz.');
          const seen = new Set();
          student.days[date] = { absent: Boolean(d.absent), tasks: d.tasks.map(t => {
            if (!t || typeof t.id !== 'string' || !/^[\w-]{1,90}$/.test(t.id) || seen.has(t.id) || !clean(t.title, 120) || !['pending', 'done', 'missed'].includes(t.status)) throw new Error('Görev sonucu geçersiz.');
            if (!validScore(taskPoints(t))) throw new Error('Geçmiş davranış puanı geçersiz.');
            if (t.sourceId !== undefined && (typeof t.sourceId !== 'string' || !/^[\w-]{1,90}$/.test(t.sourceId) || ['__proto__','constructor','prototype'].includes(t.sourceId) || t.sourceId === t.id)) throw new Error('Davranış bağlantısı geçersiz.');
            if (t.awardedAt !== undefined && (!Number.isFinite(t.awardedAt) || t.awardedAt < 0)) throw new Error('Ödül zamanı geçersiz.');
            seen.add(t.id); return { id: t.id, title: clean(t.title, 120), icon: taskIcon(t.icon), points: taskPoints(t), status: t.status,
              ...(t.sourceId !== undefined ? {sourceId:t.sourceId} : {}), ...(t.awardedAt !== undefined ? {awardedAt:t.awardedAt} : {}) };
          }) };
        }
        const feedIds=new Set();
        student.feeds = s.feeds.map(f => {
          if (!f || !datePattern.test(f.day) || !Number.isFinite(f.at) || f.at < 0) throw new Error('Besleme kaydı geçersiz.');
          if(f.id!==undefined){if(typeof f.id!=='string'||!/^[\w-]{1,90}$/.test(f.id)||['__proto__','constructor','prototype'].includes(f.id)||feedIds.has(f.id))throw new Error('Besleme kimliği geçersiz.');feedIds.add(f.id);}
          return { ...(f.id!==undefined?{id:f.id}:{}), day: f.day, at: f.at, ...(f.creditReversed === true ? {creditReversed:true} : {}) };
        });
        // Current score and older completed seasons both count as evidence of a
        // previously earned milestone; never transmit this flag to visitors.
        student.characterUnlocked=s.characterUnlocked===true || earned(student)>=100 || !!species(student.species).unlockAt;
        return student;
      });
      const inferredStart = cls.students.flatMap(student => Object.keys(student.days)).sort()[0] || dayKey();
      if (c.seasonStartedOn !== undefined && !datePattern.test(c.seasonStartedOn)) throw new Error('Mevcut sezon başlangıç tarihi geçersiz.');
      cls.seasonStartedOn = typeof c.seasonStartedOn === 'string' && datePattern.test(c.seasonStartedOn) ? c.seasonStartedOn : inferredStart;
      if (c.seasons !== undefined && (!Array.isArray(c.seasons) || c.seasons.length > 20)) throw new Error('Sezon geçmişi geçersiz.');
      cls.seasons = (c.seasons || []).map(season => {
        if (!season || !clean(season.label, 50) || !datePattern.test(season.startedOn) || !datePattern.test(season.endedOn) || !Array.isArray(season.students) || season.students.length > 60 || !Array.isArray(season.awards) || season.awards.length > 30000) throw new Error('Sezon arşivi geçersiz.');
        const archivedStudents = season.students.map(student => {
          if (!student || typeof student.id !== 'string' || !/^[\w-]{1,90}$/.test(student.id) || !clean(student.name) || !Number.isSafeInteger(student.points) || student.points < 0 || student.points > 80000000 || !Number.isSafeInteger(student.feeds) || student.feeds < 0 || student.feeds > 80000000) throw new Error('Sezon öğrenci kaydı geçersiz.');
          return { id: student.id, name: clean(student.name), species: species(student.species).id, points: student.points, feeds: student.feeds };
        });
        const archivedIds = new Set(archivedStudents.map(student => student.id));
        if (archivedIds.size !== archivedStudents.length) throw new Error('Sezon arşivinde yinelenen öğrenci var.');
        const awards = season.awards.map(award => {
          if (!award || !archivedIds.has(award.studentId) || !clean(award.name) || !datePattern.test(award.date) || !clean(award.title, 120) || !validScore(award.points) || (award.status !== undefined && !['pending','done','missed'].includes(award.status)) || (award.awardedAt !== undefined && (!Number.isFinite(award.awardedAt) || award.awardedAt < 0))) throw new Error('Sezon puan geçmişi geçersiz.');
          return { id: identifier(award.id), studentId: award.studentId, name: clean(award.name), date: award.date, title: clean(award.title, 120), icon: taskIcon(award.icon), points: award.points, status: award.status || 'done', absent: award.absent === true, awardedAt: award.awardedAt || 0 };
        });
        return { id: identifier(season.id), label: clean(season.label, 50), startedOn: season.startedOn, endedOn: season.endedOn, students: archivedStudents, awards };
      });
      for(const student of cls.students)if(cls.seasons.some(season=>season.students.some(s=>s.id===student.id&&s.points>=100)))student.characterUnlocked=true;
      if(c.growth !== undefined) {
        if (!c.growth || typeof c.growth.enabled !== 'boolean' || !validThresholds(c.growth.thresholds)) throw new Error('Büyüme için artan sırada 10 hedef puanı girin.');
        cls.growth = {enabled:c.growth.enabled, thresholds:[...c.growth.thresholds]};
      }
      if(c.teacher !== undefined) {
        if (!c.teacher || !clean(c.teacher.name) || typeof c.teacher.enabled !== 'boolean') throw new Error('Öğretmen balığı kaydı geçersiz.');
        cls.teacher = {name:clean(c.teacher.name), species:species(c.teacher.species).id, enabled:c.teacher.enabled};
        if([2,3,4,5,6,7,SPECIES_CATALOG_VERSION].includes(c.teacher.speciesCatalogVersion))cls.teacher.speciesCatalogVersion=c.teacher.speciesCatalogVersion;
      }
      if(c.goal !== undefined) cls.goal = validateGoal(c.goal);
      if(c.reefCollection!==undefined)cls.reefCollection=Reef.validate(c.reefCollection);
      if(cls.goal?.reefId&&cls.reefCollection?.id!==cls.goal.reefId)throw Error('Resif koleksiyonu ve hedefi eşleşmiyor.');
      if(c.newspaper!==undefined)cls.newspaper=Newspaper.validate(c.newspaper,cls.students.map(s=>s.id));
      cls.customization=Cosmetics.config(c.customization);
      cls.familyCustomization=c.familyCustomization===true;
      return cls;
    });
    return { version: 1, classes, activeClassId: classes.some(c => c.id === raw.activeClassId) ? raw.activeClassId : classes[0].id, settings: settingsOf(raw.settings) };
  }
  // Draw only from today's present students, independent of points or species.
  // The caller records a completed draw; closing the animation consumes no turn.
  function pickStudent(classroom, date, used = [], random = Math.random) {
    const eligible = classroom.students.filter(s => !s.isTeacher && !s.days[date]?.absent);
    if (!eligible.length) return null;
    const seen = new Set(used), remaining = eligible.filter(s => !seen.has(s.id));
    const pool = remaining.length ? remaining : eligible;
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) return null;
    return {id: pool[Math.floor(value * pool.length)].id, reset: !remaining.length,
      eligible: eligible.length, remaining: pool.length - 1};
  }
  return { reef:Reef, startReefGoal, updateReefCollection, charactersUnlocked, unlockCharacters, canSelectSpecies, selectSpecies, visibleCosmetics:Cosmetics.effective, cosmetics:Cosmetics.normalize, customization:Cosmetics.config, unlockCustomization, dailyChampions, MAX_BEHAVIORS, MAX_DAILY_TASKS, SPECIES_CATALOG_VERSION, waterSettings, pickStudent, validBirthday, isBirthday, validAgendaStudentId, removeClass, TASK_ICON_GROUPS, TASK_ICONS, taskIcon, updateTask, behaviorChoices, awardBehavior, correctAward, growth, defaultThresholds, validThresholds, SPECIES, THEMES, uid, dayKey, clean, species, newClass, newStudent, initialState, ensureDay, earned, balance, setTask, feed, mood, validate, settingsOf, validScore, validPoints, taskPoints, completedCount, updateTaskPoints, completeAndFeed, hungerDays, rewardGroup, startGoal, goalProgress, validGoalTarget, startNewSeason };
});
