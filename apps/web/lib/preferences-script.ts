import { OPTIONS, PREFERENCES_COOKIE } from "./preferences";

/** The <html> attribute each preference sets, in the cookie's order (see preferenceAttributes). */
const ATTRIBUTES = {
  palette: "data-palette",
  scheme: "data-color-scheme",
  size: "data-article-size",
  width: "data-article-width",
  font: "data-article-font",
  shortcuts: "data-shortcuts",
  sidebar: "data-sidebar",
} satisfies Record<keyof typeof OPTIONS, string>;

/**
 * Applies the saved preferences to <html> before the first paint. It runs
 * inline in <head>, so the root layout reads no cookie and every page can be
 * prebuilt (the landing page is). Mirrors parsePreferences and
 * preferenceAttributes; lib/preferences-script.test.ts holds them together.
 */
export const PREFERENCES_SCRIPT = `(function(){try{
var o=${JSON.stringify(OPTIONS)},a=${JSON.stringify(ATTRIBUTES)},n=${JSON.stringify(`${PREFERENCES_COOKIE}=`)};
var c=document.cookie.split("; ").filter(function(p){return p.indexOf(n)===0})[0];
var s=(c?c.slice(n.length):"").split("."),r=document.documentElement,i=0;
for(var k in o){var v=o[k].indexOf(s[i])>-1?s[i]:o[k][0];i++;
if(k==="scheme"&&v==="system")r.removeAttribute(a[k]);else r.setAttribute(a[k],v)}
}catch(e){}})()`;
