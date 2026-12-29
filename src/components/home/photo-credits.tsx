import { PHOTOS } from "@/content/photos";

export function PhotoCredits() {
  return (
    <footer className="mt-7 text-13 wrap-anywhere text-on-backdrop-soft">
      <p className="inline">Photos from Wikimedia Commons, cropped: </p>
      <ul className="inline">
        {Object.values(PHOTOS).map((photo, index, all) => (
          <li key={photo.src} className="inline">
            <a href={photo.sourceUrl} className="underline">
              {photo.title}
            </a>{" "}
            by {photo.author},{" "}
            <a href={photo.licenceUrl} className="underline">
              {photo.licence}
            </a>
            {index < all.length - 1 ? "; " : "."}
          </li>
        ))}
      </ul>
    </footer>
  );
}
