import {
  IconGitlab,
  IconGithub,
  IconGmail,
  IconTelegram,
  IconWhatsapp,
} from '@/assets/brand-icons'

export const apps = [
  {
    name: 'GitHub',
    provider: 'github',
    logo: <IconGithub />,
    desc: 'Connect your GitHub account.',
  },
  {
    name: 'GitLab',
    provider: 'gitlab',
    logo: <IconGitlab />,
    desc: 'Connect your GitLab account.',
  },
  {
    name: 'Gmail',
    provider: 'google',
    logo: <IconGmail />,
    desc: 'Connect your Google account. Email access is not requested.',
  },
  {
    name: 'Telegram',
    provider: 'telegram',
    logo: <IconTelegram />,
    desc: 'Connect a Telegram bot using its BotFather token.',
  },
  {
    name: 'WhatsApp',
    provider: 'whatsapp',
    logo: <IconWhatsapp />,
    desc: 'Connect a WhatsApp Business account with Meta.',
  },
] as const
