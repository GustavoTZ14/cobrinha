import urlTrilha from '../assets/sons/trilha.mp3?url';
import urlMordida from '../assets/sons/mordida.mp3?inline';
import { avisos, idioma } from '../i18n';

const aviso = avisos[idioma(document.documentElement.lang)];
const botao = document.querySelector<HTMLButtonElement>('#som')!;
let ligado = true;
let jogando = false;
let contexto: AudioContext | undefined;
let mordida: AudioBuffer | undefined;
let efeito: AudioBufferSourceNode | undefined;

try {
	ligado = localStorage.getItem('som') !== 'off';
} catch {
	// O botão continua disponível quando o navegador bloqueia o armazenamento.
}

async function carregar(ctx: AudioContext, url: string) {
	const resposta = await fetch(url);
	if (!resposta.ok) throw new Error('Não foi possível carregar o áudio.');
	return ctx.decodeAudioData(await resposta.arrayBuffer());
}

function tocar(ctx: AudioContext, som: AudioBuffer, volume: number, repetir = false) {
	const fonte = ctx.createBufferSource();
	const ganho = ctx.createGain();
	fonte.buffer = som;
	fonte.loop = repetir;
	ganho.gain.value = volume;
	fonte.connect(ganho).connect(ctx.destination);
	fonte.start();
	return fonte;
}

function iniciarAudio() {
	const ctx = new AudioContext();
	// Carregue separadamente para que a mordida não precise esperar pela música.
	carregar(ctx, urlMordida)
		.then(som => { mordida = som; })
		.catch(() => console.warn('Efeito da mordida indisponível.'));
	carregar(ctx, urlTrilha)
		.then(som => tocar(ctx, som, 0.45, true))
		.catch(() => console.warn('Trilha indisponível.'));
	return ctx;
}

function atualizarAudio() {
	if (!ligado || !jogando || document.hidden) {
		efeito?.stop();
		efeito = undefined;
		// A suspensão conserva o ponto da música ao pausar e retomar.
		void contexto?.suspend().catch(() => {});
		return;
	}
	if (!window.AudioContext) return;
	try {
		contexto ??= iniciarAudio();
		void contexto.resume().catch(() => {});
	} catch {
		// Falhas no dispositivo de áudio não devem interromper o jogo.
		botao.disabled = true;
	}
}

export function somDaPartida(ativa: boolean) {
	jogando = ativa;
	atualizarAudio();
}

export function tocarMordida() {
	if (!ligado || !jogando || document.hidden || !contexto || !mordida) return;
	efeito?.stop();
	efeito = tocar(contexto, mordida, 0.5);
}

function atualizarBotao() {
	botao.setAttribute('aria-pressed', String(ligado));
	botao.title = ligado ? aviso.silenciar : aviso.ativar;
}

atualizarBotao();
botao.addEventListener('click', () => {
	ligado = !ligado;
	atualizarBotao();
	atualizarAudio();
	botao.blur();
	try {
		localStorage.setItem('som', ligado ? 'on' : 'off');
	} catch {
		// Mantenha a preferência nesta aba.
	}
});

document.addEventListener('visibilitychange', atualizarAudio);
