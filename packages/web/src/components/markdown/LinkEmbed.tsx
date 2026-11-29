import { type Embed, youtubeSrc } from '../../helpers/embeds'
import { t } from '../../i18n/t'
import { VideoPlayer } from '../VideoPlayer'

/**
 * What a lone link shows under it in a page: the YouTube player, the picture, the video (in
 * Kovar's player), the sound, or the PDF. `name` is the link's text.
 */
export function LinkEmbed({ embed, name }: { embed: Embed; name: string }) {
  switch (embed.kind) {
    case 'youtube':
      return (
        <span className={`md-embed md-embed-yt${embed.tall ? ' tall' : ''}`}>
          <iframe
            src={youtubeSrc(embed.id)}
            title={name || t('components.markdown.linkEmbed.youtubeVideo')}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            // oxlint-disable-next-line react/iframe-missing-sandbox -- the frame is youtube-nocookie.com, another origin: its player needs its own scripts and origin, and can't reach kovar's
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          />
        </span>
      )
    case 'image':
      return (
        <span className="md-embed md-embed-img">
          <img src={embed.src} alt={name} loading="lazy" />
        </span>
      )
    case 'video':
      return (
        <span className="md-embed md-embed-video">
          <VideoPlayer className="kv-embed" src={embed.src} name={name || 'Video'} />
        </span>
      )
    case 'audio':
      return (
        <span className="md-embed md-embed-audio">
          {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- studio sound has no caption track */}
          <audio
            src={embed.src}
            controls
            preload="metadata"
            aria-label={name || t('components.markdown.linkEmbed.sound')}
          />
        </span>
      )
    case 'pdf':
      return (
        <span className="md-embed md-embed-pdf">
          {/* oxlint-disable-next-line react/iframe-missing-sandbox -- Chrome refuses to show a PDF in a sandboxed frame; the file comes with its own strict policy */}
          <iframe src={embed.src} title={name || t('components.markdown.linkEmbed.pdf')} loading="lazy" />
        </span>
      )
    default:
      return embed satisfies never
  }
}
