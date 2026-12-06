import React from 'react';
import { Text } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import ErrorBoundary from '../src/components/ErrorBoundary';

let shouldCrash = true;
function Bomb() {
  if (shouldCrash) throw new Error('boom');
  return <Text>todo bien</Text>;
}

describe('ErrorBoundary', () => {
  let errorSpy;
  beforeEach(() => {
    shouldCrash = true;
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => errorSpy.mockRestore());

  it('muestra los hijos si no hay error', async () => {
    shouldCrash = false;
    await render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText('todo bien')).toBeTruthy();
  });

  it('si un hijo falla, muestra el aviso en vez de cerrarse', async () => {
    await render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Algo ha fallado')).toBeTruthy();
    expect(screen.getByText('Reintentar')).toBeTruthy();
  });

  it('Reintentar vuelve a mostrar la app cuando el fallo ya no ocurre', async () => {
    await render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    shouldCrash = false;
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(screen.getByText('todo bien')).toBeTruthy();
  });
});
