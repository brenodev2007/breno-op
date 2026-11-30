// Símbolo do site. A imagem é usada como máscara, então acompanha as cores do tema.
// endereço completo: dentro do CSS publicado, um caminho relativo apontaria para a pasta errada
const url = (f) => `url("${new URL(`${import.meta.env.BASE_URL}logo/${f}.webp`, document.baseURI).href}")`;
export const Simbolo = ({ grande, className = '' }) => <span className={'simbolo ' + className} aria-hidden="true" style={{ '--simbolo': url(grande ? 'simbolo' : 'simbolo-p') }} />;
// símbolo grande com o nome embaixo, para as telas de entrada
export const Marca = ({ children = 'RPG Fichas' }) => <div className="marca-entrada"><Simbolo grande /><span className="disp marca-nome" data-t={typeof children === 'string' ? children : undefined}>{children}</span></div>;
