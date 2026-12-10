import { render, screen } from '@testing-library/react';
import { Pager } from '../src/components/Paged';

describe('the pager', () => {
  it('goes back to the last page there is when the total drops', () => {
    const onPage = vi.fn();
    const pager = (total: number, page: number) => (
      <Pager label="Calls" total={total} page={page} size={10} onPage={onPage} onSize={() => {}} />
    );
    const { rerender } = render(pager(110, 10));
    expect(onPage).not.toHaveBeenCalled();
    expect(screen.getByRole('navigation')).toHaveTextContent('101–110 of 110 · page 11 of 11');

    rerender(pager(95, 10));
    expect(onPage).toHaveBeenCalledWith(9);
    rerender(pager(95, 9));
    expect(screen.getByRole('navigation')).toHaveTextContent('91–95 of 95 · page 10 of 10');
    expect(onPage).toHaveBeenCalledTimes(1);
  });
});
