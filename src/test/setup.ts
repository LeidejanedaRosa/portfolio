import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect } from 'vitest';
import * as axeMatchers from 'vitest-axe/matchers';

// waitFor/findBy desistem em 1 s por padrão, perto do tempo do primeiro teste de
// um arquivo (que paga o aquecimento). Com a CPU disputada, falham sem defeito
// nenhum. O limite só diz quando desistir: o waitFor termina assim que a
// condição vale. Mesmo valor do react-vite-template.
configure({ asyncUtilTimeout: 3000 });

// vitest-axe 0.1 não registra o matcher sozinho — fazemos manualmente.
expect.extend(axeMatchers);

// jsdom não implementa IntersectionObserver — stub para componentes que o
// usam (scroll spy, `whileInView` do Framer Motion em `<Reveal />`) montarem
// sem quebrar. `observe()` dispara o callback na hora com isIntersecting:true
// — sem layout real no jsdom pra decidir "está na tela", assumimos que já
// está: senão `whileInView` nunca dispara em teste, e conteúdo revelado por
// scroll fica preso em opacity:0 pra sempre. Testes que precisam de controle
// fino sobre quando/quais seções intersectam substituem este stub localmente
// (ex.: use-active-section.test, que registra seu próprio mock via
// `vi.stubGlobal` — não depende deste default).
if (typeof window.IntersectionObserver === 'undefined') {
    class IntersectionObserverStub {
        readonly root = null;
        readonly rootMargin = '';
        readonly thresholds: ReadonlyArray<number> = [];
        constructor(private readonly callback: IntersectionObserverCallback) {}
        observe(target: Element) {
            this.callback(
                [
                    {
                        target,
                        isIntersecting: true,
                        intersectionRatio: 1,
                    } as IntersectionObserverEntry,
                ],
                this as unknown as IntersectionObserver,
            );
        }
        unobserve() {}
        disconnect() {}
        takeRecords(): IntersectionObserverEntry[] {
            return [];
        }
    }
    const stub =
        IntersectionObserverStub as unknown as typeof IntersectionObserver;
    window.IntersectionObserver = stub;
    globalThis.IntersectionObserver = stub;
}

// jsdom não implementa ResizeObserver — stub no-op para componentes que o
// usam para medir elementos (ex.: Navigation publicando --nav-height).
if (typeof window.ResizeObserver === 'undefined') {
    class ResizeObserverStub {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    const stub = ResizeObserverStub as unknown as typeof ResizeObserver;
    window.ResizeObserver = stub;
    globalThis.ResizeObserver = stub;
}

// jsdom não implementa matchMedia — stub para hooks de media query
// (framer-motion useReducedMotion, etc.). Padrão: nenhuma media query casa.
if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string): MediaQueryList => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        }),
    });
}

// jsdom não implementa getContext() do <canvas> — o axe-core sonda canvas
// ao auditar a página (parte do rastreamento de contraste de cor) e isso
// gerava um aviso "Not implemented" em todo teste com axe, sem quebrar nada.
// O método em si já existe no jsdom (não dá pra testar "if ausente" como
// os outros stubs) — ele só loga esse aviso internamente antes de devolver
// null por não ter o pacote `canvas` instalado. Sobrescrever com null direto
// pula esse log sem mudar o comportamento (mesmo retorno de um navegador
// real sem suporte a um tipo de contexto específico).
HTMLCanvasElement.prototype.getContext = (() =>
    null) as typeof HTMLCanvasElement.prototype.getContext;

// jsdom não implementa showModal()/close() do <dialog> nativo (usado pelo
// PrivacyDialog pra focus trap + inert de fundo grátis do navegador).
// Polyfill mínimo: reflete `.open` e dispara "close" (mesmo evento nativo
// que o componente escuta, cobrindo tanto ESC quanto o botão Fechar).
if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.open = true;
    };
}
if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        if (!this.open) return;
        this.open = false;
        this.dispatchEvent(new Event('close'));
    };
}
// Browsers fecham o <dialog> modal aberto sozinhos ao apertar ESC — jsdom não
// simula isso, então replicamos aqui pra quem testar via teclado.
document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openDialog =
        document.querySelector<HTMLDialogElement>('dialog[open]');
    openDialog?.dispatchEvent(new Event('cancel'));
    openDialog?.close();
});

// Cada teste começa com um DOM limpo e sem estado persistido — sem vazamento
// entre casos (localStorage e a classe .dark do <html> sobrevivem ao cleanup).
afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
});
