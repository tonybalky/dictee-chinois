// Keep existing shared links working after the move to the home screen.
const home = new URL('../',location.href);
home.search=location.search;
location.replace(home);
