import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import MessagesPage from '../pages/MessagesPage';
import { getDayLabel, getPreview, groupMessagesByDay } from '../messageUtils';

const renderMessages = (options) =>
  renderWithProviders(<MessagesPage />, {
    route: ROUTES.MESSAGES,
    path: ROUTES.MESSAGES,
    ...options,
  });

describe('MessagesPage', () => {
  it('lists conversations and opens the most recent one', async () => {
    renderMessages();
    const list = await screen.findByRole('complementary', { name: 'Conversations' });
    const conversations = await within(list).findAllByRole('button', { name: /dr\.|nurse/i });
    expect(conversations.length).toBeGreaterThanOrEqual(8);

    const thread = await screen.findByRole('region', { name: /conversation with/i });
    expect(await within(thread).findByText(/incoming MI in bay 3/i)).toBeInTheDocument();
    expect(within(thread).getByText(/Cath lab notified/i)).toBeInTheDocument();
    expect(within(thread).getByRole('textbox', { name: /message/i })).toBeInTheDocument();
  });

  it('shows unread counts and clears them once a thread is read', async () => {
    const { user } = renderMessages();
    const list = await screen.findByRole('complementary', { name: 'Conversations' });
    const unread = await within(list).findAllByRole('button', { name: /unread/ });
    expect(unread.length).toBeGreaterThan(0);

    await user.click(unread[unread.length - 1]);
    await vi.waitFor(async () => {
      expect(within(list).queryAllByRole('button', { name: /unread/ })).toHaveLength(
        unread.length - 1,
      );
    });
  });

  it('sends a message with Enter and keeps it in the thread', async () => {
    const { user } = renderMessages();
    const thread = await screen.findByRole('region', { name: /conversation with/i });
    const input = within(thread).getByRole('textbox', { name: /message/i });

    expect(within(thread).getByRole('button', { name: 'Send message' })).toBeDisabled();
    await user.type(input, 'Patient stable after PCI.{Enter}');

    expect(await within(thread).findByText('Patient stable after PCI.')).toBeInTheDocument();
    expect(input).toHaveValue('');
    await vi.waitFor(() => expect(within(thread).queryByText(/Sending/)).not.toBeInTheDocument());
  });

  it('keeps a failed message with a retry option', async () => {
    server.use(http.post(apiUrl('/messages/conversations/:id/messages'), () => fail(503, 'down')));
    const { user } = renderMessages();
    const thread = await screen.findByRole('region', { name: /conversation with/i });
    await user.type(
      within(thread).getByRole('textbox', { name: /message/i }),
      'Are you free?{Enter}',
    );

    expect(await within(thread).findByText(/Not sent/)).toBeInTheDocument();
    expect(within(thread).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('starts a new conversation with a colleague', async () => {
    const { user } = renderMessages();
    await screen.findByRole('region', { name: /conversation with/i });

    await user.click(screen.getByRole('button', { name: 'New conversation' }));
    const dialog = await screen.findByRole('dialog', { name: 'New conversation' });
    const contacts = await within(dialog).findAllByRole('button', { name: /dr\./i });
    const target = contacts[contacts.length - 1];
    const name = within(target).getAllByText(/^Dr\. /)[0].textContent;
    await user.click(target);

    expect(
      await screen.findByRole('region', { name: `Conversation with ${name}` }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'New conversation' })).not.toBeInTheDocument();
  });

  it('shows an error state when conversations fail to load', async () => {
    server.use(http.get(apiUrl('/messages/conversations'), () => fail(500, 'boom')));
    renderMessages();
    expect(await screen.findByText(/server encountered a problem/i)).toBeInTheDocument();
  });
});

describe('message utils', () => {
  it('labels days and groups consecutive messages', () => {
    const now = new Date();
    const base = now.getTime() - 60 * 60 * 1000;
    const messages = [
      { id: '1', fromMe: false, body: 'a', createdAt: new Date(base).toISOString() },
      { id: '2', fromMe: false, body: 'b', createdAt: new Date(base + 60_000).toISOString() },
      { id: '3', fromMe: true, body: 'c', createdAt: new Date(base + 120_000).toISOString() },
    ];
    const [today] = groupMessagesByDay(messages);
    expect(today.label).toBe('Today');
    expect(today.messages.map((m) => m.grouped)).toEqual([false, true, false]);
    expect(getDayLabel(new Date(now.getTime() - 86_400_000).toISOString(), now)).toBe('Yesterday');
  });

  it('prefixes own messages in previews', () => {
    expect(getPreview({ body: 'Hi', fromMe: true })).toBe('You: Hi');
    expect(getPreview(null)).toBe('No messages yet');
  });
});
