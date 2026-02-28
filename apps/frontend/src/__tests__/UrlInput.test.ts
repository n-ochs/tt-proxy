import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import UrlInput from "../components/UrlInput.vue";

describe("UrlInput", () => {
  it("renders the form with input and button", () => {
    const wrapper = mount(UrlInput, { props: { loading: false } });
    expect(wrapper.find("input#url-input").exists()).toBe(true);
    expect(wrapper.find("button[type='submit']").exists()).toBe(true);
  });

  it('shows "A URL is required." when submitting empty input', async () => {
    const wrapper = mount(UrlInput, { props: { loading: false } });
    await wrapper.find("form").trigger("submit");
    expect(wrapper.find("#url-error").text()).toBe("A URL is required.");
  });

  it('shows "Not a valid TikTok link." when submitting a non-TikTok URL', async () => {
    const wrapper = mount(UrlInput, { props: { loading: false } });
    await wrapper.find("input").setValue("https://example.com/video");
    await wrapper.find("form").trigger("submit");
    expect(wrapper.find("#url-error").text()).toBe("Not a valid TikTok link.");
  });

  it('emits "submit" event with valid TikTok URL', async () => {
    const wrapper = mount(UrlInput, { props: { loading: false } });
    const validUrl = "https://www.tiktok.com/@user/video/1234567890";
    await wrapper.find("input").setValue(validUrl);
    await wrapper.find("form").trigger("submit");
    expect(wrapper.emitted("submit")).toBeTruthy();
    expect(wrapper.emitted("submit")![0]).toEqual([validUrl]);
  });

  it("button is disabled when loading prop is true", () => {
    const wrapper = mount(UrlInput, { props: { loading: true } });
    expect(wrapper.find("button").attributes("disabled")).toBeDefined();
  });
});
