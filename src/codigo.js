// O que a pessoa digitou ou colou (o código, o link ou o convite inteiro) → só o código.
// Ele usa apenas 0-9 e a-f, então "O" só pode ser zero e "l"/"i" só podem ser um.
export function lerCodigo(txt) {
  const s = String(txt || '').trim().toLowerCase();
  const m = s.match(/#entrar\/([a-z0-9]+)/) || s.match(/c[óo]digo[^a-z0-9]*([a-z0-9]{6})(?![a-z0-9])/);
  return (m ? m[1] : s).replace(/[^a-z0-9]/g, '').replace(/o/g, '0').replace(/[il]/g, '1').slice(0, 40);
}
