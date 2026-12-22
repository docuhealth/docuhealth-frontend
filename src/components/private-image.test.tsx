import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PrivateImage } from "@/components/private-image";

const image = (src: string | null) => (
  <PrivateImage src={src} alt="Chest" fallback={<p>File unavailable</p>} />
);

it("keeps the link that loaded, and tries the newest once it fails", () => {
  const { rerender } = render(image("/first"));
  rerender(image("/second"));
  expect(screen.getByAltText("Chest")).toHaveAttribute("src", "/first");

  fireEvent.error(screen.getByAltText("Chest"));
  expect(screen.getByAltText("Chest")).toHaveAttribute("src", "/second");

  fireEvent.error(screen.getByAltText("Chest"));
  expect(screen.getByText("File unavailable")).toBeInTheDocument();
  rerender(image("/third"));
  expect(screen.getByAltText("Chest")).toHaveAttribute("src", "/third");
  rerender(image(null));
  expect(screen.getByAltText("Chest")).toHaveAttribute("src", "/third");
});
