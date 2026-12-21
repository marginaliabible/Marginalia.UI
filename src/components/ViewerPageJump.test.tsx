import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ViewerPageJump from './ViewerPageJump';

describe('ViewerPageJump', () => {
  it('shows the page label with a jump tooltip', () => {
    render(<ViewerPageJump page={8} pageCount={28} onGoToPage={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' })).toHaveTextContent(
      'Page 8 / 28'
    );
  });

  it('turns the page number into an input on click', () => {
    render(<ViewerPageJump page={8} pageCount={28} onGoToPage={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' }));

    expect(screen.getByLabelText('Go to page (1–28)')).toHaveValue('8');
    expect(screen.getByRole('button', { name: 'Go to page' })).toBeInTheDocument();
  });

  it('jumps on Enter and via the arrow button, and restores viewer focus', async () => {
    const onGoToPage = jest.fn();
    const focusTarget = document.createElement('div');
    focusTarget.className = 'pdf-viewer-stage';
    const scrollRoot = document.createElement('div');
    scrollRoot.className = 'pdf-viewer-container';
    focusTarget.appendChild(scrollRoot);
    document.body.appendChild(focusTarget);
    const focusTargetRef = { current: focusTarget };
    const focusSpy = jest.spyOn(scrollRoot, 'focus');

    try {
      const { rerender } = render(
        <ViewerPageJump
          page={8}
          pageCount={28}
          onGoToPage={onGoToPage}
          focusTargetRef={focusTargetRef}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' }));
      const input = screen.getByLabelText('Go to page (1–28)');
      fireEvent.change(input, { target: { value: '12' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onGoToPage).toHaveBeenCalledWith(12);
      expect(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' })).toBeInTheDocument();
      await waitFor(() => expect(focusSpy).toHaveBeenCalled());

      onGoToPage.mockClear();
      focusSpy.mockClear();
      rerender(
        <ViewerPageJump
          page={12}
          pageCount={28}
          onGoToPage={onGoToPage}
          focusTargetRef={focusTargetRef}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' }));
      fireEvent.change(screen.getByLabelText('Go to page (1–28)'), { target: { value: '3' } });
      fireEvent.click(screen.getByRole('button', { name: 'Go to page' }));

      expect(onGoToPage).toHaveBeenCalledWith(3);
      await waitFor(() => expect(focusSpy).toHaveBeenCalled());
    } finally {
      focusSpy.mockRestore();
      focusTarget.remove();
    }
  });

  it('cancels on Escape, restores the label, and refocuses the viewer body', async () => {
    const onGoToPage = jest.fn();
    const focusTarget = document.createElement('div');
    focusTarget.className = 'pdf-viewer-stage';
    focusTarget.tabIndex = 0;
    const scrollRoot = document.createElement('div');
    scrollRoot.className = 'pdf-viewer-container';
    focusTarget.appendChild(scrollRoot);
    document.body.appendChild(focusTarget);
    const focusTargetRef = { current: focusTarget };
    const focusSpy = jest.spyOn(scrollRoot, 'focus');

    try {
      render(
        <ViewerPageJump
          page={8}
          pageCount={28}
          onGoToPage={onGoToPage}
          focusTargetRef={focusTargetRef}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' }));
      const input = screen.getByLabelText('Go to page (1–28)');
      fireEvent.keyDown(input, { key: 'Escape' });
      fireEvent.blur(input);

      expect(onGoToPage).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' })).toHaveTextContent(
        'Page 8 / 28'
      );

      await waitFor(() => expect(focusSpy).toHaveBeenCalled());
    } finally {
      focusSpy.mockRestore();
      focusTarget.remove();
    }
  });

  it('opens the jump input on Ctrl+G', () => {
    render(<ViewerPageJump page={8} pageCount={28} onGoToPage={jest.fn()} />);

    fireEvent.keyDown(window, { key: 'g', ctrlKey: true });

    expect(screen.getByLabelText('Go to page (1–28)')).toHaveValue('8');
  });

  it('clamps out-of-range values when jumping', () => {
    const onGoToPage = jest.fn();
    render(<ViewerPageJump page={8} pageCount={28} onGoToPage={onGoToPage} />);

    fireEvent.click(screen.getByRole('button', { name: 'Tap to jump to page [Ctrl+G]' }));
    fireEvent.change(screen.getByLabelText('Go to page (1–28)'), { target: { value: '999' } });
    fireEvent.keyDown(screen.getByLabelText('Go to page (1–28)'), { key: 'Enter' });

    expect(onGoToPage).toHaveBeenCalledWith(28);
  });
});
