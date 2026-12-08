import type { Meta } from "@storybook/react-vite";
import { Button, ContrastScope, Icon } from "src";
import { Css } from "src/Css";
import { withRouter } from "src/utils/sb";

export default {
  title: "Playground/Button",
  component: Button,
  decorators: [withRouter()],
  parameters: { chromatic: { disableSnapshot: true } },
} as Meta;

export function AsyncButton() {
  return (
    <>
      <div>
        <h2>
          Clicking the button will disable it for 2 seconds (while async request is in progress) and show a loading icon
        </h2>
        <Button label="Upload" onClick={async () => await new Promise((resolve) => setTimeout(resolve, 2000))} />
      </div>
      <div css={Css.mt4.$}>
        <h2>An Inflight label may be provided. End adornments are replaced with spinner</h2>
        <Button
          label="Upload"
          endAdornment={<Icon icon={"cloudUpload"} />}
          icon="templates"
          labelInFlight="Uploading"
          onClick={async () => await new Promise((resolve) => setTimeout(resolve, 2000))}
        />
      </div>
    </>
  );
}
export function ConstrastAsyncButton() {
  return (
    <ContrastScope>
      <div css={Css.white.$}>
        <h2 css={Css.mb2.$}>Spinner inherits contrast tokens from scope</h2>
        <Button
          label="Upload"
          endAdornment={<Icon icon={"cloudUpload"} />}
          icon="templates"
          labelInFlight="Uploading"
          onClick={async () => await new Promise((resolve) => setTimeout(resolve, 2000))}
        />
      </div>
    </ContrastScope>
  );
}

ConstrastAsyncButton.globals = { backgrounds: { value: "dark" } };
