import "./v-scroll.js";
import "./page.css";

const TOTAL = 100,
  list_el = document.querySelector("#vibe-list"),
  makeItem = (index) => {
    const item_el = document.createElement("article"),
      title_el = document.createElement("h2"),
      text_el = document.createElement("p");

    item_el.className = "vibe_item";
    title_el.textContent = `Welcome to vibe ${index}`;
    text_el.textContent = `This row is regular DOM content rendered inside <v-scroll>.`;
    item_el.append(title_el, text_el);
    return item_el;
  };

list_el.append(...Array.from({ length: TOTAL }, (_, index) => makeItem(index)));
