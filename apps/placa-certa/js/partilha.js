// Placa Certa: texto de partilha do horário de Natal. Sem DOM: a área de transferência é injetada.

// Cópia de ../partilha-natal.txt (sem a quebra de linha final). Está no código para a cópia ser imediata
// no clique (o Safari recusa-a depois de um fetch); os testes falham se divergir do ficheiro.
export const TEXTO_PARTILHA_NATAL = 'Vai fechar ou mudar de horário no Natal? Faça o cartaz para a porta, acerte as datas e imprima em A4, sem conta nem registo: https://davidcacote.github.io/empresa-autonoma/placa-certa/?modelo=horario-natal';

/** true se copiou; false se a área de transferência não existir ou recusar (nunca lança). */
export async function copiar(texto, areaTransferencia = globalThis.navigator?.clipboard) {
  try {
    await areaTransferencia.writeText(texto);
    return true;
  } catch { return false; }
}
