const telefone = document.querySelector('#telefone');

if (telefone) {
  telefone.addEventListener('input', () => {
    let valor = telefone.value.replace(/\D/g, '').slice(0, 11);

    if (valor.length > 6) {
      valor = valor.replace(/^(\d{2})(\d{5})(\d{0,4}).*/, '($1) $2-$3');
    } else if (valor.length > 2) {
      valor = valor.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
    } else {
      valor = valor.replace(/^(\d*)/, '($1');
    }

    telefone.value = valor;
  });
}
