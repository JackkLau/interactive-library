// Optional editorial details for the supplied books. New files work without an entry here.
export const editions: Record<string, {
  slug: string; category: string; format: string; cover: string;
  description: string; aliases?: string; isbn?: string; added?: string;
}> = {
  '工作、消费主义和新穷人-全书图解': {
    slug: 'work-consumerism-and-the-new-poor', added: '2026-12-16',
    category: '社会学', format: '全书图解', cover: '/images/bauman.webp',
    description: '当衡量人的标准从工作能力变成消费能力，谁成了消费社会里的“新穷人”？',
    aliases: 'Work Consumerism and the New Poor Zygmunt Bauman', isbn: '9787552036107',
  },
  '天幕红尘-全本互动阅读': {
    slug: 'tian-mu-hong-chen', added: '2026-12-16',
    category: '长篇小说', format: '互动阅读', cover: '/images/tianmu.webp',
    description: '1991 年，莫斯科的一场变故将叶子农卷入一笔跨国债务。一句“见路不走”，牵动了几个人的命运。',
  },
  '背叛-全文互动阅读': {
    slug: 'bei-pan', added: '2026-12-18',
    category: '长篇小说', format: '互动阅读', cover: '/images/bei-pan.webp',
    description: '记者夏英杰替同事去上海看守所探望宋一坤。短短三分钟的会面，让她决定再去一趟上海。',
  },
  '遥远的救世主-全文互动阅读': {
    slug: 'yao-yuan-de-jiu-shi-zhu', added: '2026-12-18',
    category: '长篇小说', format: '互动阅读', cover: '/images/yao-yuan-de-jiu-shi-zhu.webp',
    description: '一张唱片让刑警芮小丹走近了隐居古城的丁元英。她向他要一份特别的礼物，王庙村的音箱生意由此开场。',
  },
};
