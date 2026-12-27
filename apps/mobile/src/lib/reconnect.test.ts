import { onReconnect } from './reconnect';

const wifi = { isConnected: true, isInternetReachable: true, type: 'wifi' };

it('runs when a connection comes back, not on the first state or a small change', () => {
  const listener = jest.fn();
  const told = onReconnect(listener);
  told(wifi);
  told({ ...wifi });
  expect(listener).not.toHaveBeenCalled();

  told({ isConnected: false, isInternetReachable: false, type: 'none' });
  expect(listener).not.toHaveBeenCalled();
  told(wifi);
  expect(listener).toHaveBeenCalledTimes(1);
});

it('runs when the internet becomes reachable, and on another kind of network', () => {
  const listener = jest.fn();
  const told = onReconnect(listener);
  told({ ...wifi, isInternetReachable: false });
  told(wifi);
  expect(listener).toHaveBeenCalledTimes(1);
  told({ ...wifi, type: 'cellular' });
  expect(listener).toHaveBeenCalledTimes(2);
});
