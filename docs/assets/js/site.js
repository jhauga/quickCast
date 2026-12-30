// The website's one script. Every page works without it.
(function () {
  "use strict";

  // The menu is written open, so it shows with scripts off. On a narrow window it starts
  // closed behind its Menu button, and it opens again when the window grows wide.
  var menu = document.querySelector("details.menu");
  var wide = window.matchMedia("(min-width: 900px)");
  if (menu) {
    menu.open = wide.matches;
    wide.addEventListener("change", function (event) {
      if (event.matches) menu.open = true;
    });
  }

  // A wide window's menu scrolls by itself. Bring the current page's link into view, a
  // third of the way down, so the page's sections show under it.
  var column = document.querySelector(".site-header");
  var current = document.querySelector('.menu a[aria-current="page"]');
  if (column && current && wide.matches && current.offsetTop + current.offsetHeight > column.clientHeight) {
    column.scrollTop = current.offsetTop - column.clientHeight / 3;
  }

  // Tick boxes. The layout writes one for each [ ] in a table's Done column. Each gets
  // its row's name, and this browser remembers a page's ticks, so a reload keeps them.
  var boxes = Array.prototype.slice.call(document.querySelectorAll("td.tick input"));
  var store = null;
  try {
    store = window.localStorage;
  } catch (error) {
    // No storage, as in some private windows: the boxes still tick.
  }
  var stepOf = function (box) {
    var row = box.closest("tr");
    return row && row.cells[1] ? row.cells[1].textContent.trim() : "";
  };
  var keyOf = function (box) {
    return "quickcast-tick:" + location.pathname + ":" + stepOf(box);
  };
  var save = function (box) {
    try {
      if (store) store.setItem(keyOf(box), box.checked ? "1" : "0");
    } catch (error) {
      // Storage is full or off: the tick shows until the page is left.
    }
  };
  var tables = [];
  boxes.forEach(function (box) {
    var name = box.parentNode.querySelector(".visually-hidden");
    if (name && stepOf(box)) name.textContent = "Done: " + stepOf(box);
    var saved = store ? store.getItem(keyOf(box)) : null;
    if (saved !== null) box.checked = saved === "1";
    box.addEventListener("change", function () {
      save(box);
    });
    var table = box.closest("table");
    if (tables.indexOf(table) < 0) tables.push(table);
  });
  tables.forEach(function (table) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "clear-ticks";
    button.textContent = "Clear the ticks";
    button.addEventListener("click", function () {
      Array.prototype.forEach.call(table.querySelectorAll("td.tick input"), function (box) {
        box.checked = false;
        save(box);
      });
    });
    table.insertAdjacentElement("afterend", button);
  });

  // The board choice. A board is a section, a heading and what follows it, that holds a
  // picture from assets/mockup/. A page with two or more gets a Board list above the
  // first, and shows one board at a time. The chosen board's section name goes into the
  // address, so a link can open the page with that board showing.
  var boards = [];
  Array.prototype.forEach.call(document.querySelectorAll("main h2[id]"), function (heading) {
    var parts = [heading];
    for (var next = heading.nextElementSibling; next && next.tagName !== "H2"; next = next.nextElementSibling) parts.push(next);
    var pictured = parts.some(function (part) {
      return part.querySelector('img[src*="assets/mockup/"]');
    });
    if (pictured) boards.push({ id: heading.id, name: heading.textContent.trim(), parts: parts });
  });
  if (boards.length > 1) {
    var choice = document.createElement("label");
    choice.className = "board-choice";
    choice.appendChild(document.createTextNode("Board"));
    var list = document.createElement("select");
    boards.forEach(function (board) {
      var option = document.createElement("option");
      option.value = board.id;
      option.textContent = board.name;
      list.appendChild(option);
    });
    choice.appendChild(list);
    boards[0].parts[0].parentNode.insertBefore(choice, boards[0].parts[0]);

    var show = function (id) {
      boards.forEach(function (board) {
        board.parts.forEach(function (part) {
          part.hidden = board.id !== id;
        });
      });
      list.value = id;
    };
    var asked = function () {
      var id = decodeURIComponent(location.hash.slice(1));
      var known = boards.some(function (board) {
        return board.id === id;
      });
      return known ? id : "";
    };
    show(asked() || boards[0].id);
    list.addEventListener("change", function () {
      show(list.value);
      history.replaceState(null, "", "#" + list.value);
    });
    // A link to a board, such as the menu's, cannot scroll to a hidden section.
    window.addEventListener("hashchange", function () {
      if (!asked()) return;
      show(asked());
      document.getElementById(asked()).scrollIntoView();
    });
  }
})();
