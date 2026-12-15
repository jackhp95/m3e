import { css, html, nothing, type PropertyValues } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { sanitizeMediaUrl } from "@a2ui/web_core/universal";
import { AudioPlayerApi, ImageApi, VideoApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/avatar";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";

const FIT: Readonly<Record<string, string>> = {
  contain: "contain",
  cover: "cover",
  fill: "fill",
  none: "none",
  scaleDown: "scale-down",
};

/** A2UI `Image`. No M3E element draws a bitmap, so this is a native `<img>`; `avatar` uses `m3e-avatar`. */
export class M3eA2uiImage extends M3eA2uiElement<typeof ImageApi> {
  static readonly tagName = "m3e-a2ui-image";

  static override styles = css`
    :host {
      display: block;
    }
    :host img {
      display: block;
      max-width: 100%;
    }
    :host([variant="icon"]) img {
      width: 24px;
      height: 24px;
    }
    :host([variant="smallFeature"]) img {
      width: 50px;
      height: 50px;
    }
    :host([variant="mediumFeature"]) img {
      width: 150px;
      height: 150px;
    }
    :host([variant="largeFeature"]) img {
      width: 400px;
      height: 400px;
    }
    :host([variant="header"]) img {
      width: 100%;
      height: 200px;
    }
    :host([variant="avatar"]) m3e-avatar {
      --m3e-avatar-size: 40px;
    }
    :host([variant="avatar"]) img {
      width: 100%;
      height: 100%;
    }
  `;

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.setAttribute("variant", this.controller.props?.variant ?? "mediumFeature");
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const variant = props.variant ?? "mediumFeature";
    const image = html`<img
      src=${sanitizeMediaUrl(props.url) ?? nothing}
      alt=${props.accessibility?.label ?? props.description ?? ""}
      style=${styleMap({ objectFit: FIT[props.fit ?? "fill"] ?? "fill" })}
    />`;
    return variant === "avatar" ? html`<m3e-avatar>${image}</m3e-avatar>` : image;
  }
}

/** A2UI `Video`: a native `<video controls>`; the poster goes through `sanitizeMediaUrl`. */
export class M3eA2uiVideo extends M3eA2uiElement<typeof VideoApi> {
  static readonly tagName = "m3e-a2ui-video";

  static override styles = css`
    :host {
      display: block;
    }
    :host video {
      display: block;
      width: 100%;
      border-radius: var(--md-sys-shape-corner-value-medium, 12px);
    }
  `;

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`<video
      controls
      src=${sanitizeMediaUrl(props.url) ?? nothing}
      poster=${sanitizeMediaUrl(props.posterUrl) ?? nothing}
    ></video>`;
  }
}

/** A2UI `AudioPlayer`: a native `<audio controls>` with its optional description above it. */
export class M3eA2uiAudioPlayer extends M3eA2uiElement<typeof AudioPlayerApi> {
  static readonly tagName = "m3e-a2ui-audio-player";

  static override styles = css`
    :host {
      display: block;
    }
    :host audio {
      display: block;
      width: 100%;
    }
    :host .description {
      margin-block-end: 0.25rem;
      font-size: var(--md-sys-typescale-body-small-font-size, 0.75rem);
      color: var(--md-sys-color-on-surface-variant, inherit);
    }
  `;

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`${props.description ? html`<div class="description">${props.description}</div>` : nothing}
      <audio controls src=${sanitizeMediaUrl(props.url) ?? nothing}></audio>`;
  }
}

export const Image: CatalogComponent = implement(ImageApi, M3eA2uiImage);
export const Video: CatalogComponent = implement(VideoApi, M3eA2uiVideo);
export const AudioPlayer: CatalogComponent = implement(AudioPlayerApi, M3eA2uiAudioPlayer);
