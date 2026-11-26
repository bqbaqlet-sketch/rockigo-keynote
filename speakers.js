"use strict";
const container = document.getElementById("script-scenes");
const navigation = document.getElementById("scene-links");
const format = seconds => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2,"0");
function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  if (className) element.className = className;
  return element;
}
let start = 0;
for (const [index, scene] of RUN_OF_SHOW.entries()) {
  const id = "scene-" + (index + 1);
  const end = start + scene.seconds;
  const timing = format(start) + "–" + format(end) + " · " + scene.speaker;
  const article = node("article","","scene-note");
  article.id = id;
  article.append(node("p",timing,"slot"),node("h3",scene.title),node("p",scene.text),node("p",scene.cue,"cue"));
  container.append(article);
  const link = node("a",format(start) + " " + scene.title);
  link.href = "#" + id;
  navigation.append(link);
  start = end;
}
document.getElementById("summary").textContent = "Два спикера · " + format(start) + " на сцене · 30–45 секунд на живое демо";
document.getElementById("print").addEventListener("click",() => window.print());
