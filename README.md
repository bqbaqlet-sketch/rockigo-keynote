# RockiGo — презентация ANABIOS

- [Открыть презентацию](https://bqbaqlet-sketch.github.io/rockigo-keynote/)
- [Открыть сценарий двух спикеров](https://bqbaqlet-sketch.github.io/rockigo-keynote/speakers.html)

Семь сцен автоматически проигрываются при открытии страницы. Показ длится 3:19, затем на экране остаётся QR-код RockiGo. Обновление страницы начинает показ с первой сцены. Сценарий для спикеров открывается отдельной ссылкой.

Сценарий и тайминг находятся в show-script.js. HTML, стили и медиа публикуются из корня main. Для локального просмотра запустите статический сервер, например python -m http.server 8000. Команда node build-offline.mjs собирает автономный HTML с моделью и скриншотами. Модель отображает Model Viewer, текст лицензии находится в assets/LICENSE-model-viewer.txt.
