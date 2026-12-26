import { skins } from './skins';
import { somDaPartida, tocarMordida } from './sons';
import { avisos, idioma } from '../i18n';

type Vetor = [number, number];
type Estado = 'inicio' | 'jogando' | 'pausa' | 'fim';

const aviso = avisos[idioma(document.documentElement.lang)];
const jogo = document.querySelector<HTMLElement>('#cobrinha')!;
const campo = jogo.querySelector('canvas')!;
const tela = campo.getContext('2d')!;
const placar = jogo.querySelector('#pontos')!;
const indicadorVelocidade = jogo.querySelector<HTMLElement>('#velocidade')!;
const melhor = jogo.querySelector('#recorde')!;
const mensagem = jogo.querySelector('[role="status"]')!;
const avisoTeclado = mensagem.querySelector('.teclado')!;
const avisoToque = mensagem.querySelector('.toque')!;
const seletor = jogo.querySelector<HTMLElement>('.skins')!;
const botoes = seletor.querySelectorAll<HTMLButtonElement>('[data-skin]');
let skin = skins[0];
const tamanho = 5;
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
const duracaoMordida = 360;
let mordida: { posicao: Vetor; inicio: number } | undefined;
let quadroMordida: number;
const ladoMaior = campo.width / tamanho;
const ladoMenor = campo.height / tamanho;
let colunas: number;
let linhas: number;
let tabuleiro: HTMLCanvasElement;
const teclas: Record<string, Vetor> = {
	ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
	w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};

let estado: Estado = 'inicio';
let temporizador: number;
let cobra: Vetor[];
let direcao: Vetor;
const fila: Vetor[] = [];
const pressionadas = new Map<string, number>();
const paredes = new Set<number>();
const paredeL: Vetor[] = [
	[0, 0], [0, 1], [0, 2], [0, 3], [0, 4],
	[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5],
];
const paredeZigueZague: Vetor[] = [
	[0, 0], [1, 0], [2, 0], [3, 0],
	[3, 1], [3, 2],
	[3, 3], [4, 3], [5, 3], [6, 3],
	[6, 4], [6, 5],
	[6, 6], [7, 6], [8, 6], [9, 6],
];
let comida: Vetor;
let pontos = 0;
let recorde = 0;

try {
	recorde = Number(localStorage.getItem('rec')) || 0;
	const salva = localStorage.getItem('skin');
	skin = skins.find(({ id }) => id === salva) ?? skins[0];
} catch {
	// O jogo também funciona com o armazenamento bloqueado.
}

function igual(a: Vetor, b: Vetor) {
	return a[0] === b[0] && a[1] === b[1];
}

function temObstaculo([x, y]: Vetor) {
	return paredes.has(y * colunas + x);
}

function adicionarParede() {
	const modelo = pontos >= 500 ? paredeZigueZague : paredeL;
	const [cx, cy] = cobra[0];
	const ocupadas = new Set(cobra.map(([x, y]) => y * colunas + x));

	// Deixe uma casa de passagem entre paredes, inclusive nas diagonais.
	for (const casa of paredes) {
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				ocupadas.add(casa + dy * colunas + dx);
			}
		}
	}

	function livre(x: number, y: number) {
		if (x < 1 || y < 1 || x >= colunas - 1 || y >= linhas - 1) return false;
		if (Math.abs(cx - x) <= 8 && Math.abs(cy - y) <= 8) return false;
		return !ocupadas.has(y * colunas + x);
	}

	const total = colunas * linhas;
	const inicio = Math.floor(Math.random() * total);
	const rotacao = Math.floor(Math.random() * 4);
	for (let tentativa = 0; tentativa < 4; tentativa++) {
		const angulo = (rotacao + tentativa) % 4;
		const forma = modelo.map(([x, y]): Vetor => {
			if (angulo === 1) return [-y, x];
			if (angulo === 2) return [-x, -y];
			if (angulo === 3) return [y, -x];
			return [x, y];
		});
		for (let i = 0; i < total; i++) {
			const posicao = (inicio + i) % total;
			const x = posicao % colunas;
			const y = Math.floor(posicao / colunas);
			if (!forma.every(([dx, dy]) => livre(x + dx, y + dy))) continue;
			for (const [dx, dy] of forma) paredes.add((y + dy) * colunas + x + dx);
			return;
		}
	}
}

function novaComida() {
	do {
		comida = [Math.floor(Math.random() * colunas), Math.floor(Math.random() * linhas)];
	} while (temObstaculo(comida) || cobra.some((parte) => igual(parte, comida)));
}

function dimensoes(): Vetor {
	if (campo.clientWidth && campo.clientHeight && getComputedStyle(campo).getPropertyValue('--celular').trim() === '1') {
		// Distribua o mesmo número aproximado de casas pela área útil da tela.
		const proporcao = campo.clientWidth / campo.clientHeight;
		const total = ladoMenor * ladoMaior;
		return [Math.round(Math.sqrt(total * proporcao)), Math.round(Math.sqrt(total / proporcao))];
	}
	const alturaLivre = jogo.clientHeight - 2 * mensagem.clientHeight - seletor.offsetHeight;
	return alturaLivre > jogo.clientWidth ? [ladoMenor, ladoMaior] : [ladoMaior, ladoMenor];
}

function ajustarCampo(largura: number, altura: number) {
	if (colunas === largura && linhas === altura) return;
	colunas = largura;
	linhas = altura;
	campo.width = colunas * tamanho;
	campo.height = linhas * tamanho;
	jogo.style.setProperty('--proporcao', String(colunas / linhas));
	tabuleiro = criarTabuleiro();
}

function reiniciar() {
	ajustarCampo(...dimensoes());
	cobra = Array.from({ length: 6 }, (_, i) => [Math.floor(colunas / 4) - i, Math.floor(linhas / 2)]);
	direcao = [1, 0];
	fila.length = 0;
	paredes.clear();
	pontos = 0;
	novaComida();
	desenhar();
}

function criarTabuleiro() {
	const fundo = document.createElement('canvas');
	fundo.width = campo.width;
	fundo.height = campo.height;
	const contexto = fundo.getContext('2d')!;
	for (let y = 0; y < linhas; y++) {
		for (let x = 0; x < colunas; x++) {
			contexto.fillStyle = (x + y) % 2 ? '#f4edd5' : '#fbf7e8';
			contexto.fillRect(x * tamanho, y * tamanho, tamanho, tamanho);
		}
	}
	return fundo;
}

function desenharCasa([x, y]: Vetor, cor: string) {
	tela.fillStyle = cor;
	tela.fillRect(x * tamanho, y * tamanho, tamanho, tamanho);
}

function desenharCobra() {
	cobra.forEach(([x, y], i) => {
		const cor = i === 0 ? skin.cabeca : skin.cores[(i - 1) % skin.cores.length];
		desenharCasa([x, y], cor);
		const px = x * tamanho;
		const py = y * tamanho;
		if (i === 0) {
			const [dx, dy] = direcao;
			tela.fillStyle = '#fffdf5';
			for (const lado of [-1, 1]) {
				tela.fillRect(px + 2 + dx + lado * dy, py + 2 + dy + lado * dx, 1, 1);
			}
		} else {
			tela.fillStyle = '#27173138';
			tela.fillRect(px, py + tamanho - 1, tamanho, 1);
			tela.fillStyle = skin.brilho;
			tela.fillRect(px + 1, py + 1, 2, 1);
		}
	});
}

function desenharMordida([x, y]: Vetor, progresso: number) {
	const centroX = x * tamanho + 2;
	const centroY = y * tamanho + 2;
	const cores = ['#e3582b', '#efa817', skin.cores[0], skin.brilho];

	// As faíscas partem da comida, enquanto o pulso acompanha a cabeça.
	tela.save();
	tela.globalAlpha = 1 - progresso ** 2;
	for (let i = 0; i < 10; i++) {
		const angulo = (i + 0.5) * Math.PI / 5;
		const raio = 4 + (i % 2 ? 15 : 22) * (1 - (1 - progresso) ** 2);
		const px = centroX + Math.round(Math.cos(angulo) * raio);
		const py = centroY + Math.round(Math.sin(angulo) * raio + 6 * progresso ** 2);
		tela.fillStyle = cores[i % cores.length];
		if (i % 2 === 0 && progresso < 0.65) {
			tela.fillRect(px - 1, py, 3, 1);
			tela.fillRect(px, py - 1, 1, 3);
		} else {
			const lado = progresso < 0.5 ? 2 : 1;
			tela.fillRect(px, py, lado, lado);
		}
	}
	tela.restore();

	const pulso = Math.round(2 * Math.sin(Math.PI * Math.min(1, progresso * 2)));
	const [cx, cy] = cobra[0];
	tela.fillStyle = skin.cabeca;
	tela.fillRect(cx * tamanho - pulso, cy * tamanho, tamanho + 2 * pulso, tamanho);
	tela.fillRect(cx * tamanho, cy * tamanho - pulso, tamanho, tamanho + 2 * pulso);
}

function desenharCampo() {
	tela.drawImage(tabuleiro, 0, 0);
	if (mordida) {
		cancelAnimationFrame(quadroMordida);
		const progresso = (performance.now() - mordida.inicio) / duracaoMordida;
		if (estado === 'jogando' && progresso < 1 && !movimentoReduzido.matches) {
			desenharMordida(mordida.posicao, progresso);
			quadroMordida = requestAnimationFrame(desenharCampo);
		} else {
			mordida = undefined;
		}
	}
	for (const casa of paredes) {
		const x = casa % colunas;
		const y = Math.floor(casa / colunas);
		desenharCasa([x, y], '#504945');
		tela.fillStyle = '#928374';
		tela.fillRect(x * tamanho + 1, y * tamanho + 1, tamanho - 2, tamanho - 2);
	}
	desenharCobra();
	desenharCasa(comida, '#9d0006');
}

function desenhar() {
	desenharCampo();
	placar.textContent = String(pontos).padStart(4, '0');
	melhor.textContent = String(recorde).padStart(4, '0');
}

function pontuar() {
	const nivel = Math.floor(pontos / 100);
	pontos += 7;
	if (Math.floor(pontos / 100) > nivel) adicionarParede();
	if (pontos <= recorde) return;
	recorde = pontos;
	try {
		localStorage.setItem('rec', String(recorde));
	} catch {
		// O recorde fica em memória durante a sessão.
	}
}

function acelerar() {
	// Um toque rápido para fazer uma curva mantém a velocidade normal.
	for (const [tecla, inicio] of pressionadas) {
		if (igual(teclas[tecla], direcao) && performance.now() - inicio >= 120) return true;
	}
	return false;
}

function passo() {
	direcao = fila.shift() ?? direcao;
	const [x, y] = cobra[0];
	const cabeca: Vetor = [x + direcao[0], y + direcao[1]];
	const comeu = igual(cabeca, comida);
	const fora = cabeca[0] < 0 || cabeca[0] >= colunas || cabeca[1] < 0 || cabeca[1] >= linhas;
	// A ponta da cauda libera a casa no mesmo passo em que a cabeça avança.
	const corpo = comeu ? cobra : cobra.slice(0, -1);
	if (fora || temObstaculo(cabeca) || corpo.some((parte) => igual(parte, cabeca))) return finalizar();

	cobra.unshift(cabeca);
	if (comeu) {
		mordida = { posicao: cabeca, inicio: performance.now() };
		tocarMordida();
		pontuar();
		if (cobra.length + paredes.size === colunas * linhas) return finalizar();
		novaComida();
	} else {
		cobra.pop();
	}
	desenhar();
	const intervalo = Math.max(45, 90 - cobra.length);
	const acelerando = acelerar();
	indicadorVelocidade.hidden = !acelerando;
	temporizador = window.setTimeout(passo, acelerando ? intervalo / 2 : intervalo);
}

function soltarTeclas() {
	pressionadas.clear();
	indicadorVelocidade.hidden = true;
}

function mudarEstado(novo: Estado, aviso: string, avisoCelular = aviso) {
	soltarTeclas();
	estado = novo;
	jogo.dataset.estado = novo;
	somDaPartida(novo === 'jogando');
	avisoTeclado.textContent = aviso;
	avisoToque.textContent = avisoCelular;
}

function finalizar() {
	mudarEstado('fim', aviso.fim, aviso.fimToque);
	desenhar();
}

function jogar() {
	if (estado === 'jogando') return;
	if (estado !== 'pausa') reiniciar();
	mudarEstado('jogando', '');
	temporizador = window.setTimeout(passo, 120);
}

function alternarPausa() {
	if (estado !== 'jogando') return jogar();
	window.clearTimeout(temporizador);
	mudarEstado('pausa', aviso.pausa);
	desenharCampo();
}

function virar([dx, dy]: Vetor) {
	if (estado === 'fim') return;
	jogar();
	const ultima = fila.at(-1) ?? direcao;
	if (fila.length < 2 && (dx ? ultima[0] === 0 : ultima[1] === 0)) {
		fila.push([dx, dy]);
	}
}

function normalizarTecla(tecla: string) {
	return tecla.length === 1 ? tecla.toLowerCase() : tecla;
}

window.addEventListener('keydown', (evento) => {
	if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
	if (evento.target instanceof Element && evento.target.closest('a, summary')) return;
	if (window.scrollY > window.innerHeight / 2) return;
	const tecla = normalizarTecla(evento.key);
	if (evento.target instanceof HTMLButtonElement && (tecla === 'Enter' || tecla === ' ')) return;
	if (teclas[tecla]) {
		evento.preventDefault();
		if (evento.repeat || estado === 'fim') return;
		virar(teclas[tecla]);
		pressionadas.set(tecla, performance.now());
	} else if (tecla === ' ') {
		evento.preventDefault();
		if (!evento.repeat) alternarPausa();
	} else if (tecla === 'Enter' && !evento.repeat) {
		jogar();
	}
});

window.addEventListener('keyup', (evento) => {
	pressionadas.delete(normalizarTecla(evento.key));
});
window.addEventListener('blur', soltarTeclas);

function marcarSkin() {
	for (const botao of botoes) {
		botao.setAttribute('aria-pressed', String(botao.dataset.skin === skin.id));
	}
}

marcarSkin();
for (const botao of botoes) {
	botao.addEventListener('click', () => {
		skin = skins.find(({ id }) => id === botao.dataset.skin)!;
		marcarSkin();
		desenhar();
		botao.blur();
		try {
			localStorage.setItem('skin', skin.id);
		} catch {
			// A escolha continua ativa mesmo sem armazenamento local.
		}
	});
}

let inicio: Vetor | undefined;
jogo.addEventListener('pointerdown', (evento) => {
	if (!evento.isPrimary || evento.button !== 0) return;
	if (evento.target instanceof Element && evento.target.closest('button, .skins, a')) return;
	jogo.setPointerCapture(evento.pointerId);
	inicio = [evento.clientX, evento.clientY];
});

jogo.addEventListener('pointercancel', (evento) => {
	if (evento.isPrimary) inicio = undefined;
});

jogo.addEventListener('pointerup', (evento) => {
	if (!evento.isPrimary || !inicio) return;
	const dx = evento.clientX - inicio[0];
	const dy = evento.clientY - inicio[1];
	inicio = undefined;
	if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return alternarPausa();
	virar(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
});

reiniciar();

// Gire todas as casas juntas para manter a partida ao virar o celular.
function girarCampo() {
	const horizontal = colunas > linhas;
	const girar = ([x, y]: Vetor): Vetor => horizontal ? [linhas - 1 - y, x] : [y, colunas - 1 - x];
	const girarDirecao = ([x, y]: Vetor): Vetor => horizontal ? [-y, x] : [y, -x];
	cobra = cobra.map(girar);
	comida = girar(comida);
	direcao = girarDirecao(direcao);
	fila.splice(0, fila.length, ...fila.map(girarDirecao));
	if (mordida) mordida.posicao = girar(mordida.posicao);
	const novasParedes = Array.from(paredes, casa => girar([casa % colunas, Math.floor(casa / colunas)]));
	ajustarCampo(linhas, colunas);
	paredes.clear();
	for (const [x, y] of novasParedes) paredes.add(y * colunas + x);
	desenharCampo();
}

new ResizeObserver(() => {
	const [largura, altura] = dimensoes();
	if (largura === colunas && altura === linhas) return;
	if (estado === 'inicio') reiniciar();
	else if ((largura > altura) !== (colunas > linhas)) girarCampo();
}).observe(jogo);
