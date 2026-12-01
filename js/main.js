/* Arranque del juego */
(function (RC) {
  async function start() {
    RC.bindEvents();
    try {
      await RC.D.load();
    } catch (e) {
      document.getElementById('app').innerHTML = '<div class="loading">No se pudieron cargar los datos del juego.</div>';
      return;
    }
    RC.render();
    // Colores de los equipos (a partir de su logo) para pintar paneles y partidos
    RC.FX.computeTeamColors().then(() => RC.render());
    // Nube: solo responde dentro de claude.ai con la sesión iniciada
    RC.Cloud.init();
  }
  start();
})(window.RC);
