if(new URLSearchParams(location.search).has('juego')){
  void import('./game-entry.ts');
} else {
  void import('./orientador/app.ts');
}
