// Divulgar: cada botão copia a mensagem; sem permissão, seleciona-a para copiar à mão.
import { marcarPronta } from './dom.js';

for (const botao of document.querySelectorAll('[data-copiar]')) {
  botao.addEventListener('click', async () => {
    const mensagem = document.getElementById(botao.dataset.copiar);
    const estado = botao.nextElementSibling;
    try {
      await navigator.clipboard.writeText(mensagem.textContent);
      estado.textContent = 'Mensagem copiada. Cole no WhatsApp.';
    } catch {
      getSelection().selectAllChildren(mensagem);
      estado.textContent = 'Selecionámos a mensagem: use "Copiar" no menu do telemóvel.';
    }
  });
}

marcarPronta();
