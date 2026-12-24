// Additional collections have their own navigation entry, listing and article URLs.
// Each item uses the same fields as content.config.mjs.
export const collections = [
  // {slug:"tools",title:"工具箱",label:"TOOLS",items:[...]}
];
export const navigation = [
  ["首页", "./"],
  ["知识库", "knowledge.html"],
  ["作品展厅", "gallery.html"],
  ["创作笔记", "notes.html"],
  ...collections.map(({ title, slug }) => [title, slug + ".html"]),
  ["关于我", "about.html"],
];
// The first six available entries appear on the homepage.
export const featured = [
  "gallery.html#work-coaster",
  "learn/api-call/",
  "gallery.html#work-patch-lamb",
  "posts/soda-refraction/",
  "gallery.html#work-patch-cat",
  "learn/landmarks/",
];
