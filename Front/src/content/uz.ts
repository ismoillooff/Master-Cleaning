export const uz = {
  meta: {
    title: "Clean Master — Professional cleaning va outsourcing | Toshkent",
    description:
      "Biznes markazlari, zavodlar va qurilish obyektlari uchun professional cleaning: general cleaning, remontdan keyingi tozalash, fasad va oyna yuvish, marmar polirovka. 50–200+ xodimgacha outsourcing. 7 yillik tajriba.",
    ogAlt: "Clean Master — professional cleaning va outsourcing",
  },

  nav: {
    /**
     * Locale-free destinations; `navHref()` adds the `/[locale]` prefix.
     * `/xizmatlar` is a page, the rest are homepage anchors — written as
     * `/#id` so they still work from the services page.
     */
    links: [
      { label: "Xizmatlar", href: "/xizmatlar" },
      { label: "Outsourcing", href: "/#outsourcing" },
      { label: "Imkoniyatlar", href: "/#imkoniyatlar" },
      { label: "Biz haqimizda", href: "/biz-haqimizda" },
    ],
    cta: "Bog'lanish",
    menuOpen: "Menyuni ochish",
    menuClose: "Menyuni yopish",
    skipToContent: "Asosiy kontentga o'tish",
  },

  hero: {
    eyebrow: "Professional cleaning & outsourcing",
    /** Four authored lines — the browser never chooses the breaks, so each
     *  mask reveals exactly one line at any viewport width. */
    headline: ["Mukammal", "tozalik.", "Professional", "nazorat."],
    /** The last headline line turns over through these, in order, after the
     *  authored one. Two rules: each must read naturally after the line above
     *  it ("Professional …"), and none may be longer than the longest authored
     *  line — the display size is derived from that line fitting its column. */
    headlineAlt: ["sifat.", "xizmat.", "natija."],
    subtitle:
      "Biznes markazlari, ishlab chiqarish korxonalari, qurilish obyektlari va korporativ mijozlar uchun professional cleaning va outsourcing xizmatlari.",
    ctaPrimary: "Obyektni bepul baholatish",
    ctaSecondary: "Xizmatlarni ko'rish",
    scrollHint: "Scroll",
    /** Describes the hero footage for screen readers and as the poster's alt. */
    videoAlt:
      "Clean Master jamoasi bino fasadini yuqori bosimli suv va ko'pik bilan yuvmoqda",
    /** Surfaces only in the fullscreen state — deliberately two short lines. */
    statement: ["7 yil tajriba.", "Katta obyektlar uchun professional cleaning."],
  },

  partners: {
    /** Restrained by design — the logos are the content, not this line. */
    label: "Bizga ishonch bildirgan hamkorlar",
    /** Names the marquee for screen readers; never shown. */
    listLabel: "Hamkorlar",
    /** Tooltip link, surfaced only for partners with a real website. */
    visit: "Saytga o'tish",
  },

  trust: {
    label: "Kompaniya ko'lami",
    stats: [
      { display: "7+", countUp: 7, suffix: "+", label: "yillik tajriba" },
      { display: "200+", countUp: 200, suffix: "+", label: "xodimgacha outsourcing" },
      { display: "24/7", countUp: null, suffix: "", label: "xizmat imkoniyati" },
      { display: "Professional", countUp: null, suffix: "", label: "sifat nazorati" },
    ],
  },

  services: {
    label: "Xizmatlar",
    index: "01",
    heading: ["Har bir bosqich —", "bitta professional jamoa."],
    lead: "Obyektni qabul qilishdan foydalanishga tayyor holda topshirishgacha — bitta shartnoma, bitta mas'ul jamoa.",
    items: [
      {
        num: "01",
        title: "General cleaning",
        desc: "Butun obyektni tizimli chuqur tozalash: pol, devor, shift, sanitar tugunlar va umumiy zonalar.",
      },
      {
        num: "02",
        title: "Remontdan keyingi tozalash",
        desc: "Qurilish changi, bo'yoq, gips va sement qoldiqlarini olib tashlash. Obyekt foydalanishga tayyor topshiriladi.",
      },
      {
        num: "03",
        title: "Fasad va oyna yuvish",
        desc: "Baland binolar oynalari, shisha va alyukobond fasadlar — sanoat alpinizmi va ko'tarish texnikasi bilan.",
      },
      {
        num: "04",
        title: "Granit va marmar",
        desc: "Chuqur tozalash, polirovka va kristallash. Tabiiy tosh qoplamaning dastlabki ko'rinishini tiklash.",
      },
      {
        num: "05",
        title: "Pol professional cleaning",
        desc: "Keramogranit, epoksid va sanoat pollari uchun mashinali chuqur ishlov.",
      },
      {
        num: "06",
        title: "Outsourcing",
        desc: "Doimiy shartnoma asosida 50 dan 200+ gacha cleaning xodimlari va hudud tozalovchilari.",
      },
    ],
  },

  showcase: {
    label: "Ish yo'nalishlari",
    index: "02",
    heading: ["Har bir sirt uchun", "o'z texnologiyasi."],
    lead: "Obyekt turi texnika, kimyoviy vosita va xavfsizlik talablarini belgilaydi.",
    items: [
      {
        num: "01",
        title: "General cleaning",
        desc: "Ofis qavatlari, koridorlar, yig'ilish zallari va umumiy foydalanish zonalari — kunlik yoki smenali jadval bo'yicha.",
      },
      {
        num: "02",
        title: "Remontdan keyin",
        desc: "Obyektni topshirishdan oldingi yakuniy bosqich: chang, bo'yoq va sement qoldiqlarini to'liq yo'qotish.",
      },
      {
        num: "03",
        title: "Fasad",
        desc: "Sanoat alpinizmi, ko'tarish texnikasi va deminerallashtirilgan suv bilan tashqi qoplamani tozalash.",
      },
      {
        num: "04",
        title: "Marmar",
        desc: "Bosqichma-bosqich abraziv ishlov, polirovka va kristallash — toshning aks ettirish qobiliyatini tiklash.",
      },
      {
        num: "05",
        title: "Pol",
        desc: "Sex pollari, ombor hududlari va tijorat maydonlari uchun mashinali chuqur tozalash.",
      },
    ],
  },

  beforeAfter: {
    label: "Natija",
    index: "03",
    heading: ["Farqni", "ko'rsatib beramiz."],
    lead: "Slayderni suring — chapda ishga qadar, o'ngda ishdan keyingi holat.",
    beforeBadge: "Before",
    afterBadge: "After",
    dragHint: "Suring",
    sliderLabel: "Ishga qadar va ishdan keyingi holatni taqqoslash",
    categories: [
      { id: "post-construction", name: "Remont" },
      { id: "facade", name: "Fasad" },
      { id: "marble", name: "Marmar" },
      { id: "floor", name: "Pol" },
      { id: "general", name: "General" },
    ],
  },

  largeScale: {
    label: "Imkoniyat",
    index: "04",
    heading: ["Katta obyekt.", "Katta mas'uliyat."],
    text: "Biznes markazlari, zavodlar, mehmonxonalar, savdo majmualari va yirik qurilish obyektlarini alohida biriktirilgan jamoa va professional uskunalar bilan xizmat ko'rsatamiz.",
  },

  outsourcing: {
    label: "Outsourcing",
    index: "05",
    heading: ["50 dan 200+ gacha", "tayyor professional jamoa."],
    text: "Korxona va tashkilotlarga uzoq muddatli shartnoma asosida professional xodimlarni taqdim etamiz. Tanlash, o'qitish, almashtirish va nazorat — bizning zimmamizda.",
    /** Words this statement lifts into brand blue as it gains weight on scroll. */
    accent: ["professional", "nazorat"],
    bigNumber: "200+",
    features: [
      { title: "Professional o'qitilgan xodimlar", desc: "Har bir xodim obyektga chiqishdan oldin texnologiya va xavfsizlik bo'yicha tayyorgarlikdan o'tadi." },
      { title: "Supervisor nazorati", desc: "Har bir jamoaga doimiy supervisor biriktiriladi va hisobot yuritadi." },
      { title: "Smenali ish", desc: "Obyekt ish grafigiga moslashtirilgan kunduzgi, tungi yoki uzluksiz smena." },
      { title: "Doimiy sifat nazorati", desc: "Belgilangan tekshiruv varaqasi bo'yicha muntazam baholash va mijozga hisobot." },
      { title: "Xodimlarni tez almashtirish", desc: "Kasallik yoki ta'til holatida zaxira xodim bilan uzluksizlik ta'minlanadi." },
      { title: "Katta jamoalarni boshqarish", desc: "200+ xodimgacha tarkib jadval, hisobot va mas'uliyat zonalari bilan boshqariladi." },
    ],
    staffTypes: ["Cleaning xodimlari", "Farroshlar", "Hudud tozalovchilari", "Ombor xodimlari", "Ishlab chiqarish xodimlari"],
  },

  industries: {
    label: "Obyekt turlari",
    heading: "Biz ishlaydigan obyektlar",
    items: [
      "BIZNES MARKAZLARI",
      "ZAVODLAR",
      "MEHMONXONALAR",
      "SAVDO MARKAZLARI",
      "OFISLAR",
      "BANKLAR",
      "KLINIKALAR",
      "RESTORANLAR",
      "TURAR-JOY MAJMUALARI",
    ],
  },

  process: {
    label: "Ish jarayoni",
    index: "06",
    heading: ["5 bosqich.", "Bitta mukammal natija."],
    steps: [
      { num: "01", title: "Obyektni ko'zdan kechirish", desc: "Mutaxassis obyektga bepul chiqadi, maydon, qoplama turlari va ifloslanish darajasini aniqlaydi." },
      { num: "02", title: "Narx va reja", desc: "Hajm bo'yicha smeta, muddat, jamoa tarkibi va texnika ro'yxati taqdim etiladi." },
      { num: "03", title: "Jamoa shakllantirish", desc: "Obyekt turiga mos malakali xodimlar va supervisor tayinlanadi, uskunalar tayyorlanadi." },
      { num: "04", title: "Professional bajarish", desc: "Ishlar bosqichma-bosqich olib boriladi, texnologiya va xavfsizlik talablariga rioya qilinadi." },
      { num: "05", title: "Sifat nazorati va topshirish", desc: "Yakuniy qabul mijoz ishtirokida o'tkaziladi va obyekt foydalanishga tayyor topshiriladi." },
    ],
  },

  equipment: {
    label: "Uskunalar",
    index: "07",
    heading: ["Natija yaxshi", "texnikadan boshlanadi."],
    lead: "Sanoat darajasidagi uskunasiz katta maydonni belgilangan muddatda sifatli topshirib bo'lmaydi.",
    items: [
      { title: "Pol yuvish mashinalari", desc: "Katta maydonlar uchun haydovchili va yurish rejimidagi scrubber-drier'lar." },
      { title: "Bir diskli mashinalar", desc: "Marmar va granitga abraziv ishlov, polirovka va kristallash uchun." },
      { title: "Yuqori bosimli apparatlar", desc: "Fasad, beton maydon va sanoat pollaridagi qattiq ifloslanishga qarshi." },
      { title: "Sanoat changyutgichlari", desc: "Quruq va ho'l yig'ish, qurilish changi uchun HEPA filtrli modellar." },
      { title: "Sanoat alpinizmi jihozlari", desc: "Sertifikatlangan tizim va baland balandlikda ishlash uchun himoya vositalari." },
      { title: "Professional kimyo", desc: "Har bir qoplama turiga mos sertifikatlangan tozalash vositalari." },
    ],
  },

  /**
   * Case studies.
   *
   * Deliberately EMPTY. Real areas, durations and team sizes are the strongest
   * proof this site can carry — and inventing them is explicitly off the
   * table. The section renders nothing until real entries land here; the
   * layout is complete and waiting. See README.
   */
  projects: {
    label: "Portfolio",
    index: "08",
    heading: ["Bajarilgan", "loyihalar"],
    lead: "Obyekt turi, xizmat va ish hajmi.",
    items: [] as Array<{
      type: string;
      service: string;
      area?: string;
      duration?: string;
      team?: string;
    }>,
    areaLabel: "Maydon",
    durationLabel: "Muddat",
    teamLabel: "Jamoa",
  },

  why: {
    label: "Biz haqimizda",
    index: "09",
    heading: ["Nima uchun", "Clean Master?"],
    lead: "Katta obyektni topshirish muddati va sifati tasodifga bog'liq bo'lmasligi kerak.",
    items: [
      { num: "01", title: "7 yillik tajriba", desc: "2018-yildan buyon cleaning va outsourcing sohasida uzluksiz faoliyat." },
      { num: "02", title: "O'qitilgan jamoa", desc: "Har bir xodim texnologiya va xavfsizlik bo'yicha tayyorgarlikdan o'tadi." },
      { num: "03", title: "Supervisor nazorati", desc: "Jamoa ustidan doimiy nazorat va mijozga muntazam hisobot." },
      { num: "04", title: "Professional uskunalar", desc: "Sanoat darajasidagi mashinalar va sertifikatlangan kimyoviy vositalar." },
      { num: "05", title: "Katta obyektlar tajribasi", desc: "Ko'p qavatli va katta maydonli obyektlarda jadval bo'yicha ishlash amaliyoti." },
      { num: "06", title: "24/7 xizmat imkoniyati", desc: "Tungi va dam olish kunlaridagi smenalar — obyekt ishini to'xtatmasdan." },
      { num: "07", title: "Sifat nazorati", desc: "Tekshiruv varaqasi va yakuniy qabul mijoz ishtirokida." },
      { num: "08", title: "Moslashuvchan operation", desc: "Jamoa tarkibi va grafik obyekt talabiga qarab o'zgartiriladi." },
    ],
  },

  finalCta: {
    heading: ["Obyektingizni", "professional jamoaga topshiring."],
    subtitle:
      "Clean Master mutaxassisi obyektni ko'zdan kechiradi va siz uchun ish rejasini tayyorlaydi.",
  },

  contact: {
    label: "So'rov",
    heading: "Obyektni bepul baholatish",
    lead: "Formani to'ldiring — mutaxassisimiz siz bilan bog'lanadi va ko'zdan kechirish vaqtini kelishadi.",
    fields: {
      name: "Ism",
      phone: "Telefon",
      objectType: "Obyekt turi",
      objectTypePlaceholder: "Tanlang",
      service: "Xizmat turi",
      servicePlaceholder: "Tanlang",
      area: "Taxminiy maydon",
      areaPlaceholder: "Ixtiyoriy — masalan 3 000 m²",
    },
    objectTypeOptions: [
      "Biznes markazi",
      "Ofis",
      "Zavod / ishlab chiqarish",
      "Savdo markazi",
      "Mehmonxona",
      "Turar-joy majmuasi",
      "Qurilish obyekti",
      "Boshqa",
    ],
    submit: "So'rov yuborish",
    submitting: "Yuborilmoqda…",
    success: "So'rov qabul qilindi. Tez orada bog'lanamiz.",
    error: "Yuborishda xatolik. Iltimos, telefon orqali bog'laning:",
    required: "Majburiy maydon",
    invalidPhone: "Telefon raqamini to'liq kiriting",
    orCall: "yoki to'g'ridan-to'g'ri qo'ng'iroq qiling",
  },

  /**
   * Services page.
   * ───────────────────────────────────────────────────────────────────────
   * Keyed by `ServiceKey` from src/content/services.ts, so a service exists
   * in both languages or in neither. Nothing here restates homepage copy:
   * the homepage says what Clean Master does, this page says how.
   *
   * Every claim is operational — what is cleaned, with what, in what order.
   * No certification, no award, no duration or volume figure the business has
   * not confirmed.
   */
  servicesPage: {
    meta: {
      title: "Professional cleaning xizmatlari",
      description:
        "General cleaning, remontdan keyingi tozalash, fasad va baland binolar oynalarini yuvish, granit va marmarga ishlov, pol qoplamalari va 50–200+ xodimgacha outsourcing. Biznes markazlari, zavodlar va qurilish obyektlari uchun.",
    },

    hero: {
      eyebrow: "Xizmatlar",
      headline: ["Har bir obyekt uchun", "professional cleaning yechimi."],
      lead: "Uy, ofis, biznes markazi, savdo majmuasi, ishlab chiqarish korxonasi va qurilish obyektlari uchun professional cleaning xizmatlari.",
      ctaPrimary: "Obyektni bepul baholatish",
      ctaSecondary: "Xizmatlarni ko'rish",
      /** Sits under the CTAs as a plain operational fact, not a badge. */
      note: "Obyektni ko'zdan kechirish bepul. Smeta ish hajmi bo'yicha tayyorlanadi.",
    },

    index: {
      label: "Yo'nalishlar",
      index: "01",
      heading: ["Yetti yo'nalish.", "Bitta mas'ul jamoa."],
      lead: "Obyektni qabul qilishdan foydalanishga tayyor holda topshirishgacha — barchasi bitta shartnoma ostida.",
      /** Screen-reader name for the anchor list. */
      navLabel: "Xizmatlar bo'yicha o'tish",
    },

    /** The sticky rail that tracks which service the reader is inside. */
    rail: {
      label: "Xizmat",
    },

    services: {
      general: {
        title: "General cleaning",
        short: "General cleaning",
        summary: "Obyektni to'liq va tizimli chuqur tozalash.",
        description:
          "Uy, ofis, biznes markazi, savdo majmuasi, mehmonxona, klinika va restoran obyektlarini bosqichma-bosqich chuqur tozalash. Ish qoplama turiga qarab rejalashtiriladi va obyekt ish grafigiga moslashtiriladi.",
        inclusions: [
          "Pol qoplamalari — qoplama turiga mos mashinali ishlov",
          "Devor, eshik va eshik romlari",
          "Qo'l yetadigan shift yuzalari va ventilyatsiya panjaralari",
          "Oynalar, oyna romlari va derazaoldi",
          "Mebel yuzalari va ish joylari",
          "Sanitar tugunlar va ular uchun alohida inventar",
          "Zinapoya, koridor va umumiy foydalanish zonalari",
          "Yetib borish qiyin burchaklar va plintus chiziqlari",
        ],
        objectTypes: ["Ofis", "Biznes markazi", "Mehmonxona", "Klinika", "Restoran"],
      },

      postConstruction: {
        title: "Remontdan keyingi professional tozalash",
        short: "Remontdan keyin",
        summary: "Qurilish changidan foydalanishga tayyor obyektgacha.",
        description:
          "Remont yakunlangach obyekt hali ishlatib bo'lmaydigan holatda bo'ladi: chang ventilyatsiyaga, bo'yoq oynaga, sement esa pol choklariga o'rnashgan bo'ladi. Bu bosqich obyektni topshirishdan oldingi oxirgi ish.",
        inclusions: [
          "Qurilish changini bosqichma-bosqich yig'ish — HEPA filtrli sanoat changyutgichlari bilan",
          "Bo'yoq, gruntovka va germetik qoldiqlarini yuzalardan olib tashlash",
          "Sement va gips qoldiqlarini qoplamaga zarar yetkazmasdan tozalash",
          "Oyna, oyna romlari va profillardan qurilish plyonkasi va yopishqoq izlarni olib tashlash",
          "Pol qoplamasini mashinali chuqur yuvish",
          "Sanitar tuguni va inshootlarni ishga tayyorlash",
        ],
        objectTypes: ["Qurilish obyekti", "Yangi ofis", "Turar-joy majmuasi", "Savdo markazi"],
        /** Labels for the split panel. */
        beforeLabel: "Remontdan keyin",
        afterLabel: "Topshirishga tayyor",
      },

      facade: {
        title: "Fasad va baland binolar oynalarini yuvish",
        short: "Fasad va oyna",
        summary: "Balandlikdagi shisha, alyukobond va tashqi qoplamalar.",
        description:
          "Baland binolar oynalari, shisha va alyukobond fasadlar hamda binoning tashqi qoplamasi. Ish balandlikda olib borilganligi sababli har bir bosqich xavfsizlik talablari va ob-havo sharoitiga qarab rejalashtiriladi.",
        inclusions: [
          "Baland binolar oynalarini ichki va tashqi tomondan yuvish",
          "Shisha fasadlar — chiziq qoldirmaydigan texnologiya bilan",
          "Alyukobond va kompozit panellarni tozalash",
          "Bino tashqi qoplamasini yuqori bosimli apparat bilan yuvish",
          "Oyna profillari, ramkalar va drenaj chiziqlari",
          "Balandlikda ishlash uchun sertifikatlangan himoya tizimlari",
        ],
        objectTypes: ["Biznes markazi", "Ko'p qavatli bino", "Savdo markazi", "Zavod"],
      },

      marble: {
        title: "Granit va marmarga professional ishlov",
        short: "Granit va marmar",
        summary: "Chuqur tozalash, polirovka va kristallash.",
        description:
          "Tabiiy tosh vaqt o'tishi bilan mikro-chiziqlar to'playdi va aks ettirish qobiliyatini yo'qotadi. Ishlov bosqichma-bosqich olib boriladi — har bosqichda abraziv donadorligi kichrayadi, so'ngida yuza kristallanadi.",
        inclusions: [
          "Chuqur tozalash va eski qoplama qatlamini olib tashlash",
          "Bosqichma-bosqich abraziv ishlov — yirikdan maydaga",
          "Polirovka va yuzani tekislash",
          "Kristallash — yuzaning himoya qatlamini shakllantirish",
          "Chok va o'tish joylarini tiklash",
          "Keyingi parvarish bo'yicha tavsiyalar",
        ],
        objectTypes: ["Biznes markazi lobbi", "Mehmonxona", "Bank", "Savdo markazi"],
      },

      floor: {
        title: "Pol qoplamalarini professional tozalash",
        short: "Pol qoplamalari",
        summary: "Keramogranitdan sanoat pollarigacha — mashinali ishlov.",
        description:
          "Har bir qoplama o'z mashinasini, o'z cho'tkasini va o'z kimyoviy vositasini talab qiladi. Noto'g'ri tanlov qoplamani buzadi, shuning uchun ish avval qoplama turini aniqlashdan boshlanadi.",
        inclusions: [
          "Keramogranit va plitka",
          "Marmar va granit",
          "Beton va mozaika pollar",
          "Epoksid va sanoat qoplamalari",
          "Ombor va sex maydonlari",
          "Chok chiziqlarini alohida tozalash",
        ],
        objectTypes: ["Zavod", "Ombor", "Savdo markazi", "Biznes markazi"],
      },

      construction: {
        title: "Obyektni foydalanishga tayyor holatda topshirish",
        short: "Topshirishga tayyorlash",
        summary: "Qurilish qoldiqlari tozalanadi, obyekt qabulga tayyorlanadi.",
        description:
          "Qurilish tashkilotlari uchun alohida bosqich: obyekt buyurtmachiga topshirilishidan oldin qurilish changi, bo'yoq va sement qoldiqlaridan tozalanadi va har bir zona ko'rib chiqiladi.",
        inclusions: [
          "Qurilish changi — ventilyatsiya panjaralari va yuqori yuzalar bilan birga",
          "Bo'yoq va gruntovka qoldiqlari",
          "Sement, gips va yopishtiruvchi qoldiqlari",
          "Oyna va profillardan himoya plyonkasi",
          "Pol qoplamasini yakuniy mashinali yuvish",
          "Zona-zona yakuniy ko'rik va supervisor imzosi",
        ],
        objectTypes: ["Qurilish tashkiloti", "Yangi bino", "Turar-joy majmuasi"],
      },

      outsourcing: {
        title: "Outsourcing xizmati",
        short: "Outsourcing",
        summary: "Doimiy jamoa, supervisor va sifat nazorati bilan.",
        description:
          "Korxona va tashkilotlarga uzoq muddatli shartnoma asosida professional xodimlar taqdim etiladi. Tanlash, o'qitish, almashtirish va kundalik nazorat Clean Master zimmasida qoladi.",
        inclusions: [],
        objectTypes: [],
      },
    },

    /** Full-width dark field. Its own copy, because it is its own section. */
    outsourcing: {
      label: "Outsourcing",
      index: "07",
      heading: ["50 dan 200+ gacha", "tayyor professional jamoa."],
      staffHeading: "Xodim toifalari",
      staff: [
        "Cleaning xodimlari",
        "Farroshlar",
        "Hudud tozalovchilari",
        "Ombor xodimlari",
        "Ishlab chiqarish xodimlari",
      ],
      operationHeading: "Ish tashkiloti",
      operation: [
        {
          title: "Smenali ish",
          desc: "Kunduzgi, tungi yoki uzluksiz smena — obyekt ish grafigiga moslashtiriladi.",
        },
        {
          title: "Supervisor nazorati",
          desc: "Har bir jamoaga doimiy supervisor biriktiriladi va hisobot yuritadi.",
        },
        {
          title: "Sifat nazorati",
          desc: "Belgilangan tekshiruv varaqasi bo'yicha muntazam baholash va mijozga hisobot.",
        },
        {
          title: "Xodimlarni almashtirish",
          desc: "Kasallik yoki ta'til holatida zaxira xodim bilan uzluksizlik ta'minlanadi.",
        },
      ],
      cta: "Outsourcing bo'yicha so'rov",
    },

    standards: {
      label: "Ish standarti",
      index: "08",
      heading: ["Har bir xizmat", "qanday tashkil qilinadi?"],
      lead: "Yo'nalish har xil, tartib bir xil. Quyidagi olti nuqta har bir shartnomada takrorlanadi.",
      items: [
        {
          num: "01",
          title: "Obyektni baholash",
          desc: "Maydon, qoplama turlari, ifloslanish darajasi va kirish sharoitlari joyida aniqlanadi.",
        },
        {
          num: "02",
          title: "Jamoa",
          desc: "Obyekt turi va hajmiga mos tarkib shakllantiriladi, mas'uliyat zonalari taqsimlanadi.",
        },
        {
          num: "03",
          title: "Uskuna",
          desc: "Qoplamaga mos mashina va nasadkalar tanlanadi — noto'g'ri tanlov qoplamani buzadi.",
        },
        {
          num: "04",
          title: "Kimyoviy vositalar",
          desc: "Har bir yuza turi uchun mos professional vosita, konsentratsiya bo'yicha qat'iy nazorat bilan.",
        },
        {
          num: "05",
          title: "Supervisor nazorati",
          desc: "Ish davomida bosqichlar kuzatiladi, og'ishlar joyida tuzatiladi.",
        },
        {
          num: "06",
          title: "Yakuniy sifat tekshiruvi",
          desc: "Zona-zona qabul mijoz ishtirokida o'tkaziladi va obyekt topshiriladi.",
        },
      ],
    },

    objectTypes: {
      label: "Obyekt turlari",
      index: "10",
      heading: ["Biz ishlaydigan", "obyektlar"],
      lead: "Bir xonali ofisdan uzluksiz ishlaydigan ishlab chiqarish sexigacha.",
      items: [
        "Biznes markazlari",
        "Zavodlar",
        "Fabrikalar",
        "Ofislar",
        "Savdo markazlari",
        "Mehmonxonalar",
        "Restoranlar",
        "Klinikalar",
        "Banklar",
        "O'quv markazlari",
        "Ko'p qavatli uylar",
        "Xususiy uylar",
      ],
    },

    proof: {
      label: "Natija",
      index: "11",
      heading: ["Ishdan oldin", "va ishdan keyin."],
    },

    /** Heading over a service's inclusion list on its own page. */
    inclusionsLabel: "Nimalar kiradi",

    /**
     * Video library. Placed after the before/after proof: a visitor who has
     * read the services and seen the results is the one ready to watch the
     * work being done — before that it would be footage of a process they
     * have no context for.
     */
    videoLibrary: {
      label: "Real loyihalar",
      index: "12",
      heading: ["Ish jarayonini", "o'zingiz ko'ring."],
      lead: "Cleaning jarayonlari, bajarilgan obyektlar va professional jamoamiz faoliyatidan real videolar.",
      all: "Barchasi",
      /** Filter labels. Keys mirror `MediaService` exactly. */
      services: {
        general: "General",
        "post-construction": "Remont",
        facade: "Fasad",
        marble: "Marmar",
        floor: "Pol",
        outsourcing: "Outsourcing",
        other: "Boshqa",
      },
      filterLabel: "Video toifalari",
      /** `{title}` is replaced with the clip's own title. */
      playTemplate: "{title} videosini ko'rish",
      playFallback: "Videoni ko'rish",
      close: "Yopish",
      unavailable: "Video hozircha mavjud emas.",
      watchOnYoutube: "YouTube'da ko'rish",
      watchOnInstagram: "Instagram'da ko'rish",
      dialogLabel: "Video",
      followInstagram: "Instagram'da kuzatib boring",
    },

    faq: {
      label: "Savollar",
      index: "13",
      heading: ["Ko'p beriladigan", "savollar"],
      items: [
        {
          q: "Narx qanday hisoblanadi?",
          a: "Narx maydon, qoplama turlari, ifloslanish darajasi va ish muddatiga qarab belgilanadi. Shuning uchun smeta obyektni ko'zdan kechirgandan keyin tayyorlanadi — masofadan aniq raqam aytish obyektga ham, sizga ham adolatsiz bo'ladi.",
        },
        {
          q: "Obyektni oldindan ko'rib chiqasizmi?",
          a: "Ha. Mutaxassis obyektga bepul chiqadi, maydonni o'lchaydi, qoplama turlarini va kirish sharoitlarini aniqlaydi. Shundan keyingina ish hajmi va smeta tayyorlanadi.",
        },
        {
          q: "Katta obyektlar bilan ishlaysizmi?",
          a: "Ha. Biznes markazlari, zavodlar, savdo majmualari va ko'p qavatli qurilish obyektlari asosiy yo'nalishlarimizdan biri. Katta obyektga alohida jamoa va supervisor biriktiriladi.",
        },
        {
          q: "Remontdan keyingi cleaning qancha vaqt oladi?",
          a: "Muddat maydonga va qurilish qoldiqlarining hajmiga bog'liq. Aniq muddat obyektni ko'zdan kechirgandan so'ng, ish rejasi bilan birga taqdim etiladi.",
        },
        {
          q: "Outsourcing uchun nechta xodim taqdim etish mumkin?",
          a: "50 dan 200+ gacha. Tarkib obyekt hajmi va grafigiga qarab shakllantiriladi, kerak bo'lganda shartnoma davomida o'zgartiriladi.",
        },
        {
          q: "24/7 xizmat mavjudmi?",
          a: "Ha. Tungi va dam olish kunlaridagi smenalar obyekt ishini to'xtatmasdan ishlash imkonini beradi — bu biznes markazlari va savdo majmualari uchun ko'pincha asosiy shart.",
        },
        {
          q: "Professional uskunalar ishlatiladimi?",
          a: "Ha. Pol yuvish mashinalari, bir diskli mashinalar, yuqori bosimli apparatlar, HEPA filtrli sanoat changyutgichlari va balandlikda ishlash tizimlari. Uskuna va kimyoviy vosita qoplama turiga qarab tanlanadi.",
        },
      ],
    },

    cta: {
      heading: ["Obyektingiz uchun", "to'g'ri cleaning rejasini tayyorlaymiz."],
      lead: "Mutaxassis obyektni ko'zdan kechiradi va ish hajmi bo'yicha taklif tayyorlaydi.",
    },

    /** Repeated CTA label — one wording across the whole page. */
    ctaLabel: "Obyektni bepul baholatish",
    ctaSecondary: "Bog'lanish",
  },

  footer: {
    tagline: "Professional cleaning va outsourcing — 2018-yildan buyon.",
    navHeading: "Sahifa",
    servicesHeading: "Xizmatlar",
    contactHeading: "Kontakt",
    socialHeading: "Ijtimoiy tarmoqlar",
    addressLabel: "Manzil",
    addressLine: "Amir Temur ko'chasi, 1\nToshkent, O'zbekiston",
    hoursLabel: "Ish rejimi",
    rights: "Barcha huquqlar himoyalangan.",
    backToTop: "Yuqoriga",
  },

  /** Alt text, keyed by image-slot id. */
  /**
   * About page.
   * ───────────────────────────────────────────────────────────────────────
   * EVERY FIGURE AND CLAIM HERE IS ONE THE COMPANY ALREADY MAKES ELSEWHERE
   * on this site: 7 years since 2018, 50–200+ outsourcing staff, supervisor
   * control, 24/7 shifts, professional machinery. Nothing about project
   * counts, awards, certificates, client names, branches or headcount is
   * written, because none of that has been supplied — and an about page is
   * the worst possible place to guess.
   *
   * The 50–200+ figure is OUTSOURCING CAPACITY, and the wording keeps saying
   * so. It is not the size of the company.
   */
  aboutPage: {
    meta: {
      title: "Clean Master haqida | Professional cleaning kompaniyasi",
      description:
        "Clean Master — professional cleaning va outsourcing xizmatlari: 7 yillik tajriba, o'qitilgan jamoa, supervisor nazorati va yirik obyektlar bilan ishlash imkoniyati.",
    },

    hero: {
      index: "01",
      eyebrow: "Biz haqimizda",
      /** Two authored lines; the browser never chooses the break. */
      headline: ["7 yillik tajriba.", "Har bir detalda professional yondashuv."],
      lead: "Clean Master — turli hajmdagi obyektlar uchun professional cleaning va outsourcing xizmatlarini tashkil qiladigan tajribali jamoa.",
      note: "2018-yildan buyon uzluksiz faoliyat.",
      ctaPrimary: "Ariza qoldirish",
      ctaSecondary: "Bizning xizmatlarimiz",
    },

    story: {
      label: "Clean Master",
      index: "02",
      heading: ["Cleaning — bu faqat tozalash emas.", "Bu tizim, nazorat va mas'uliyat."],
      lead: "Har bir obyekt uchun ish hajmi, jamoa tarkibi, texnika va nazorat jarayoni alohida rejalashtiriladi.",
      /** The one scrubbed statement on the page — see ScrollHighlightText. */
      statement:
        "Har bir obyekt uchun alohida ish rejasi ishlab chiqiladi va uning bajarilishi nazorat ostida bo'ladi.",
      statementAccent: ["alohida", "nazorat"],
      scope: [
        { title: "Alohida obyektlar", desc: "Bir martalik general cleaning yoki remontdan keyingi topshiruv." },
        { title: "Korporativ mijozlar", desc: "Kunlik va smenali jadval bo'yicha doimiy xizmat ko'rsatish." },
        { title: "Yirik obyektlar", desc: "Katta maydon va ko'p qavatli hududlar uchun alohida jamoa." },
        { title: "Outsourcing shartnomalari", desc: "Uzoq muddatli asosda xodimlar bilan ta'minlash." },
      ],
    },

    scale: {
      label: "Ko'lam",
      index: "03",
      heading: ["Raqamlar", "nimani anglatadi."],
      lead: "Quyidagi ko'rsatkichlar kompaniyaning imkoniyatini bildiradi — bajarilgan loyihalar soni emas.",
      stats: [
        {
          display: "7+",
          countUp: 7,
          suffix: "+",
          label: "yillik tajriba",
          note: "2018-yildan buyon cleaning va outsourcing sohasida.",
        },
        {
          display: "50–200+",
          countUp: null,
          suffix: "",
          label: "outsourcing xodimlari",
          note: "Bitta shartnoma doirasida taqdim etish imkoniyati. Bu doimiy shtat soni emas.",
        },
        {
          display: "24/7",
          countUp: null,
          suffix: "",
          label: "xizmat imkoniyati",
          note: "Tungi va dam olish kunlaridagi smenalar — obyekt ishini to'xtatmasdan.",
        },
        {
          display: "Supervisor",
          countUp: null,
          suffix: "",
          label: "sifat nazorati",
          note: "Har bir jamoaga biriktirilgan mas'ul va muntazam hisobot.",
        },
      ],
    },

    capability: {
      label: "Imkoniyat",
      index: "04",
      heading: ["Katta obyektlar uchun", "professional tashkil etilgan jamoa."],
      lead: "Biznes markazlari, zavodlar, savdo majmualari, mehmonxonalar, qurilish obyektlari va boshqa korporativ hududlarda cleaning jarayonini tizimli ravishda tashkil qilamiz.",
      points: [
        "Obyekt hajmiga mos jamoa tarkibi",
        "Qavatlar va zonalar bo'yicha taqsimlangan javobgarlik",
        "Obyekt ish grafigiga moslashtirilgan smenalar",
        "Supervisor tomonidan kunlik nazorat",
      ],
      cta: "Obyektni bepul baholatish",
    },

    team: {
      label: "Jamoa",
      index: "05",
      heading: ["Natija jamoa bilan", "boshlanadi."],
      lead: "Xodim obyektga chiqishdan oldin tayyorgarlikdan o'tadi, jamoa esa obyekt turiga qarab shakllantiriladi.",
      points: [
        {
          title: "O'qitilgan xodimlar",
          desc: "Texnologiya, kimyoviy vositalar va xavfsizlik bo'yicha tayyorgarlik obyektga chiqishdan oldin o'tiladi.",
        },
        {
          title: "Obyektga mos tarkib",
          desc: "Jamoa maydon, qoplama turlari va ish grafigiga qarab shakllantiriladi.",
        },
        {
          title: "Taqsimlangan javobgarlik",
          desc: "Har bir zona va bosqich uchun aniq mas'ul belgilanadi.",
        },
        {
          title: "Supervisor nazorati",
          desc: "Jarayonni obyektdagi mas'ul kuzatib boradi va hisobot yuritadi.",
        },
      ],
    },

    control: {
      label: "Nazorat",
      index: "06",
      heading: ["Har bir jamoa.", "Bitta nazorat tizimi."],
      lead: "Sifat tekshiruvi ishning oxirida boshlanmaydi — u ish boshlanishidan oldin belgilangan talablar bilan boshlanadi.",
      role: {
        title: "Supervisor",
        desc: "Har bir jamoaga obyektdagi mas'ul biriktiriladi. U ish rejasini taqsimlaydi, bajarilishini kuzatadi, tekshiruv varaqasini yuritadi va mijozga hisobot beradi.",
      },
      checksLabel: "Nima tekshiriladi",
      checks: [
        { num: "01", title: "Ish hajmi", desc: "Kelishilgan zonalar va bosqichlar to'liq bajarilganmi." },
        { num: "02", title: "Qoplama holati", desc: "Ishlov qoplama turiga mos berilganmi, iz yoki shikast qolmaganmi." },
        { num: "03", title: "Zonalar", desc: "Sanitar tugunlar, umumiy zonalar va ko'zga kam tashlanadigan joylar." },
        { num: "04", title: "Xavfsizlik", desc: "Balandlik va texnika bilan ishlash qoidalariga rioya qilinganmi." },
        { num: "05", title: "Topshirish", desc: "Yakuniy qabul mijoz ishtirokida, tekshiruv varaqasi bo'yicha." },
      ],
      note: "Har bir bosqich nazorat ostida bajariladi.",
    },

    /** Overrides for the shared sections this page reuses. */
    process: { index: "07" },
    equipment: { index: "08" },

    outsourcing: {
      label: "Outsourcing",
      index: "09",
      heading: ["50 dan 200+ gacha", "professional xodimlar."],
      lead: "Korxona va tashkilotlarga uzoq muddatli shartnoma asosida tayyor cleaning va yordamchi xodimlarni taqdim etish imkoniyati.",
      big: "200+",
      rolesLabel: "Xodim yo'nalishlari",
      capabilities: [
        { title: "Cleaning xodimlari", desc: "Obyekt ichidagi kunlik va smenali tozalash ishlari." },
        { title: "Farroshlar", desc: "Bino ichi va umumiy foydalanish zonalari bo'yicha doimiy xizmat." },
        { title: "Hudud tozalovchilari", desc: "Tashqi hudud, yo'lak va avtoturargohlarni saqlash." },
        { title: "Ombor xodimlari", desc: "Ombor hududlarida yordamchi va tozalash ishlari." },
        { title: "Ishlab chiqarish xodimlari", desc: "Sex va ishlab chiqarish zonalari uchun yordamchi tarkib." },
        { title: "Smenali ish", desc: "Kunduzgi, tungi yoki uzluksiz grafik — obyekt ishiga moslashtirilgan." },
      ],
      note: "Tarkib shartnoma davomida obyekt talabiga qarab o'zgartiriladi.",
    },

    values: {
      label: "Tamoyillar",
      index: "10",
      heading: ["Ishimiz nimaga", "tayanadi."],
      items: [
        { title: "Mas'uliyat", desc: "Har bir obyektga aniq vazifa va javobgarlik bilan yondashamiz." },
        { title: "Nazorat", desc: "Cleaning jarayoni supervisor orqali nazorat qilinadi." },
        { title: "Tartib", desc: "Jamoa va ish jarayoni oldindan rejalashtiriladi." },
        { title: "Sifat", desc: "Har bir detal yakuniy tekshiruvdan o'tadi." },
        { title: "Moslashuvchanlik", desc: "Kichik va katta obyektlarga mos jamoa tashkil qilinadi." },
      ],
    },

    partners: { label: "Biz bilan ishlayotgan hamkorlar" },

    cta: {
      heading: ["Obyektingiz uchun", "professional jamoa kerakmi?"],
      lead: "Clean Master mutaxassisi obyektni ko'zdan kechiradi va ish hajmiga mos cleaning rejasini tayyorlaydi.",
    },
  },

  alt: {
    hero: "Zamonaviy biznes markazi fasadida ishlayotgan Clean Master jamoasi",
    "about-hero": "Clean Master jamoasi biznes markazi qavatida smenani boshlamoqda",
    "about-control": "Supervisor bajarilgan ishni tekshiruv varaqasi bo'yicha qabul qilmoqda",
    "services-hero": "Biznes markazi qavatida smena boshlayotgan Clean Master jamoasi",
    "service-facade-tall": "Ko'p qavatli binoning shisha fasadi balandlikdan yuvilmoqda",
    "service-construction": "Qurilish qoldiqlaridan tozalangan, topshirishga tayyor obyekt",
    "service-outsourcing-team": "Supervisor nazoratidagi outsourcing jamoasi smenaga tayyorlanmoqda",
    "service-general": "Ofis qavatida professional pol yuvish mashinasi bilan general cleaning",
    "service-post-construction": "Yangi qurilgan tijorat binosida remontdan keyingi tozalash",
    "service-facade": "Ko'p qavatli binoning shisha fasadini professional yuvish",
    "service-marble": "Korporativ lobbida marmar polni polirovka qilish",
    "service-floors": "Sanoat sexida pol qoplamasini mashinali chuqur tozalash",
    "service-outsourcing": "Smena boshida supervisor nazoratidagi cleaning jamoasi",
    "equipment-main": "Professional cleaning uskunalari to'plami",
    "equipment-detail": "Pol yuvish mashinasining ishchi qismi",
    "project-1": "Yirik biznes markazida bajarilgan cleaning ishlari",
    "project-2": "Sanoat obyektida bajarilgan cleaning ishlari",
    "ba-post-construction-before": "Remontdan keyin: tozalashdan oldingi holat",
    "ba-post-construction-after": "Remontdan keyin: tozalashdan keyingi holat",
    "ba-facade-before": "Fasad: yuvishdan oldingi holat",
    "ba-facade-after": "Fasad: yuvishdan keyingi holat",
    "ba-marble-before": "Marmar: polirovkadan oldingi holat",
    "ba-marble-after": "Marmar: polirovkadan keyingi holat",
    "ba-floor-before": "Pol qoplamasi: ishlovdan oldingi holat",
    "ba-floor-after": "Pol qoplamasi: ishlovdan keyingi holat",
    "ba-general-before": "General cleaning: tozalashdan oldingi holat",
    "ba-general-after": "General cleaning: tozalashdan keyingi holat",
  } as Record<string, string>,

  media: { pending: "Foto tayyorlanmoqda" },

  common: {
    localeName: "O'zbekcha",
    localeShort: "UZ",
    switchLocale: "Tilni o'zgartirish",
  },
};

/** Shape every locale must satisfy. `ru` is checked against it at compile time. */
export type Dictionary = typeof uz;
