// Граф исторических связей партий: слияния, расколы, ребрендинги, поглощения,
// запреты и выход из подполья. Используется для подсветки цепочки преемственности
// (Trace Lineage) при наведении и для ссылок в досье.

export const LINEAGE = [
  { from: 'rsdrp', to: 'bolsheviks', type: 'split', year: 1903, note: 'Раскол РСДРП на большевиков и меньшевиков.' },
  { from: 'rsdrp', to: 'mensheviks', type: 'split', year: 1903, note: 'Раскол РСДРП на большевиков и меньшевиков.' },
  { from: 'bolsheviks', to: 'vkp', type: 'rename', year: 1925, note: 'РКП(б) переименована в ВКП(б).' },
  { from: 'vkp', to: 'kpss', type: 'rename', year: 1952, note: 'ВКП(б) переименована в КПСС.' },
  { from: 'kpss', to: 'kprsfr', type: 'split', year: 1990, note: 'Выделение КП РСФСР внутри КПСС.' },
  { from: 'kpss', to: 'demplatform', type: 'split', year: 1990, note: '«Демократическая платформа» выходит из КПСС.' },
  { from: 'kpss', to: 'cprf', type: 'revived', year: 1993, note: 'КПРФ создана как преемница КПСС после запрета 1991 г.' },
  { from: 'kprsfr', to: 'cprf', type: 'absorbed', year: 1993, note: 'Кадры КП РСФСР уходят в КПРФ.' },
  { from: 'psr', to: 'leftsr', type: 'split', year: 1917, note: 'Раскол эсеров: левые эсеры выходят из ПСР.' },
  { from: 'vr', to: 'dvr', type: 'rename', year: 1994, note: '«Выбор России» переименован в ДВР.' },
  { from: 'kadets', to: 'dvr', type: 'revived', year: 1994, note: 'Идеологическая преемственность: кадеты → ДВР.' },
  { from: 'pres', to: 'ndr', type: 'absorbed', year: 1995, note: 'ПРЕС влилась в «Наш дом — Россия».' },
  { from: 'ndr', to: 'ovr', type: 'absorbed', year: 1999, note: 'Структуры НДР поглощены блоком ОВР.' },
  { from: 'dvr', to: 'sps', type: 'merge', year: 2001, note: 'ДВР влился в Союз правых сил.' },
  { from: 'dpr', to: 'sps', type: 'merge', year: 1999, note: 'ДПР участвовала в создании СПС.' },
  { from: 'edinstvo', to: 'er', type: 'merge', year: 2001, note: '«Единство» + ОВР = «Единая Россия».' },
  { from: 'ovr', to: 'er', type: 'merge', year: 2001, note: '«Единство» + ОВР = «Единая Россия».' },
  { from: 'apr', to: 'er', type: 'absorbed', year: 2008, note: 'АПР распущена, члены вошли в «Единую Россию».' },
  { from: 'sps', to: 'pravoedelo', type: 'rename', year: 2008, note: 'СПС преобразован в «Правое дело».' },
  { from: 'dpr', to: 'pravoedelo', type: 'absorbed', year: 2008, note: 'ДПР влилась в «Правое дело».' },
  { from: 'pravoedelo', to: 'partiarosta', type: 'rename', year: 2016, note: '«Правое дело» переименовано в Партию Роста.' },
  { from: 'gp', to: 'partiarosta', type: 'absorbed', year: 2016, note: '«Гражданская платформа» влилась в Партию Роста.' },
  { from: 'partiarosta', to: 'novye', type: 'absorbed', year: 2024, note: 'Партия Роста влилась в «Новых людей».' },
  { from: 'rodina', to: 'sr', type: 'merge', year: 2006, note: '«Родина» + «Партия жизни» + «Партия пенсионеров» = «Справедливая Россия».' },
  { from: 'partiazhizni', to: 'sr', type: 'merge', year: 2006, note: '«Родина» + «Партия жизни» + «Партия пенсионеров» = «Справедливая Россия».' },
  { from: 'pens', to: 'sr', type: 'merge', year: 2006, note: '«Родина» + «Партия жизни» + «Партия пенсионеров» = «Справедливая Россия».' },
  { from: 'patrioty', to: 'sr', type: 'merge', year: 2021, note: 'СР + «Патриоты России» + «За правду» = СРЗП.' },
  { from: 'zapravdu', to: 'sr', type: 'merge', year: 2021, note: 'СР + «Патриоты России» + «За правду» = СРЗП.' },
  { from: 'kedr', to: 'green', type: 'revived', year: 2002, note: 'Экологическая ниша КЕДР занята партией «Зелёные».' },
  { from: 'rkrp', to: 'kr', type: 'revived', year: 2012, note: 'Радикально-левая ниша РКРП → «Коммунисты России».' },
  { from: 'kpss', to: 'rkrp', type: 'split', year: 1992, note: 'РКРП выделась из КПСС.' },
];

// Запреты и подполье (для пунктирных сегментов и маркеров ×).
export const BANS = [
  { party: 'kadets', from: 1918, to: 1921, note: 'Запрет кадетов большевиками.' },
  { party: 'psr', from: 1918, to: 1921, note: 'Запрет эсеров; ПСР уходит в подполье.' },
  { party: 'mensheviks', from: 1918, to: 1921, note: 'Запрет меньшевиков.' },
  { party: 'leftsr', from: 1918, to: 1921, note: 'Запрет левых эсеров после мятежа июля 1918 г.' },
  { party: 'kpss', from: 1991.7, to: 1993, note: 'Запрет КПСС указом Ельцина (август 1991).' },
  { party: 'kprsfr', from: 1991.7, to: 1993, note: 'Запрет КП РСФСР вместе с КПСС.' },
];
