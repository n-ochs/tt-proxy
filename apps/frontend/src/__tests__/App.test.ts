import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import App from "../App.vue";

vi.mock("../composables/useVideoFetch", () => ({
  useVideoFetch: vi.fn(),
}));

import { useVideoFetch } from "../composables/useVideoFetch";
const mockedUseVideoFetch = vi.mocked(useVideoFetch);

describe("App", () => {
  it('renders the title "TikTok Clean Viewer"', () => {
    mockedUseVideoFetch.mockReturnValue({
      loading: ref(false),
      error: ref(null),
      videoSrc: ref(null),
      fetchVideo: vi.fn(),
    });
    const wrapper = mount(App);
    expect(wrapper.find("h1").text()).toBe("Clean Viewer");
  });

  it("shows loading state when fetching", () => {
    mockedUseVideoFetch.mockReturnValue({
      loading: ref(true),
      error: ref(null),
      videoSrc: ref(null),
      fetchVideo: vi.fn(),
    });
    const wrapper = mount(App);
    expect(wrapper.find("[role='status']").text()).toContain("Fetching your video");
  });

  it("shows error message when fetch fails", () => {
    mockedUseVideoFetch.mockReturnValue({
      loading: ref(false),
      error: ref("Something went wrong"),
      videoSrc: ref(null),
      fetchVideo: vi.fn(),
    });
    const wrapper = mount(App);
    expect(wrapper.find("[role='alert']").text()).toContain("Something went wrong");
  });

  it("shows video player when video is available", () => {
    mockedUseVideoFetch.mockReturnValue({
      loading: ref(false),
      error: ref(null),
      videoSrc: ref("blob:http://localhost:5173/fake-blob-url"),
      fetchVideo: vi.fn(),
    });
    const wrapper = mount(App);
    const video = wrapper.find("video");
    expect(video.exists()).toBe(true);
    expect(video.attributes("src")).toBe("blob:http://localhost:5173/fake-blob-url");
  });
});
