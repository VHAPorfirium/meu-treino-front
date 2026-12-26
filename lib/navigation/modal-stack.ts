interface OpenModal {
  dismiss: () => void;
  /** Tela em que a janela abriu. */
  pathname: string;
}

/**
 * Faz o "voltar" do aparelho fechar a janela aberta em vez de sair da tela.
 *
 * Cada janela ocupa uma entrada no histórico do navegador. Com janelas empilhadas,
 * só a de cima responde. Uma instância por aba (ver `modalStack`).
 */
export class ModalStack {
  private readonly openModals: OpenModal[] = [];
  /** Voltas que nós mesmos pedimos ao fechar pelo botão: não são do usuário. */
  private ownBackCount = 0;

  constructor(private readonly browser: Pick<Window, 'history' | 'location'>) {}

  open(dismiss: () => void): OpenModal {
    const modal = { dismiss, pathname: this.browser.location.pathname };
    this.openModals.push(modal);
    this.browser.history.pushState(this.browser.history.state, '');
    return modal;
  }

  /** Chamado quando a janela some da tela, tenha sido fechada pelo voltar ou não. */
  close(modal: OpenModal): void {
    const modalIndex = this.openModals.indexOf(modal);
    if (modalIndex === -1) return; // já saiu pelo voltar
    this.openModals.splice(modalIndex, 1);
    if (this.browser.location.pathname !== modal.pathname) return; // a pessoa já foi para outra tela
    this.ownBackCount += 1;
    this.browser.history.back();
  }

  handleBrowserBack(): void {
    if (this.ownBackCount > 0) {
      this.ownBackCount -= 1;
      return;
    }
    this.openModals.pop()?.dismiss();
  }

  dismissTop(): void {
    this.openModals[this.openModals.length - 1]?.dismiss();
  }
}
