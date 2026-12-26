import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FormError, TextField } from './form-field';

describe('erro no próprio campo', () => {
  it('liga a mensagem ao campo para leitor de tela', () => {
    const html = renderToStaticMarkup(
      <TextField label="CPF" error="Faltam 5." value="" readOnly />,
    );
    const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain(`id="${describedBy}" role="alert"`);
    expect(html).toContain('Faltam 5.');
  });

  it('sem erro, o campo não é marcado como inválido', () => {
    const html = renderToStaticMarkup(<TextField label="CPF" value="" readOnly />);
    expect(html).toContain('aria-invalid="false"');
    expect(html).not.toContain('role="alert"');
  });

  it('erro geral só ocupa espaço quando existe', () => {
    expect(renderToStaticMarkup(<FormError>{null}</FormError>)).toBe('');
  });
});
