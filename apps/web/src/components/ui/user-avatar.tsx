"use client";

import { useState } from "react";

import { cx } from "@/lib/cx";

type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

type UserAvatarProps = {
  firstName: string;
  lastName?: string | null;
  profilePhotoUrl?: string | null;
  size?: UserAvatarSize;
  className?: string;
  style?: React.CSSProperties;
};

/** Foto profilo, oppure le iniziali se la foto manca o non si carica. */
export function UserAvatar({ firstName, lastName, profilePhotoUrl, size = "sm", className, style }: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const showPhoto = profilePhotoUrl && !imgError;
  const initials = `${firstName.trim().charAt(0)}${lastName?.trim().charAt(0) ?? ""}`.toUpperCase();

  return (
    <span className={cx("ui-avatar", className)} data-size={size} style={style}>
      {showPhoto ? (
        <img src={profilePhotoUrl} alt="" onError={() => setImgError(true)} draggable={false} loading="lazy" />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
