# Connect to ComfyUI

To generate images, connect KisaraUI to your own ComfyUI. Once connected, you can open workflows and run them.

## Prerequisites

- You can start ComfyUI yourself ([What you need before you start](1-2-requirements.md))
- You can edit the command or the batch file that starts ComfyUI

## 1. Check the launch option

1. Click the "New Image generation tab" button (`+`) at the right end of the row of tabs. The "Connect to ComfyUI" dialog appears
2. Look at the command under "1. Start ComfyUI with access allowed". It already contains the address where you have KisaraUI open, so you can copy it as is

   ```shell
   python main.py --enable-cors-header <KisaraUI address>
   ```

`--enable-cors-header` is a launch option that makes ComfyUI allow requests from pages at the address you specify. Browsers block requests from a page at a different address unless the destination allows them. Without this option, KisaraUI either cannot connect, or connects but has its runs rejected.

**Note:** `--enable-cors-header` allows requests from pages opened in a browser. It does not allow network access to ComfyUI from other PCs or the internet. For details, click "About the security risks" in the "Connect to ComfyUI" dialog.

## 2. Start ComfyUI

Start ComfyUI with the launch option added. Where to add it depends on how you installed ComfyUI.

| Installation | Where to add it |
| --- | --- |
| Windows portable | Open the batch file you start ComfyUI with, such as `run_nvidia_gpu.bat`, in Notepad. On the line that contains `main.py`, add the option before `--windows-standalone-build` |
| Manual install | Add it after `python main.py` in the command |
| ComfyUI Desktop | Add it in the "Startup arguments" tab. See [Startup arguments](https://docs.comfy.org/installation/desktop/usage/build-startup-arguments) in the ComfyUI documentation |

For the portable version, the batch file looks like this:

```bat
.\python_embeded\python.exe -s ComfyUI\main.py --enable-cors-header <KisaraUI address> --windows-standalone-build
pause
```

When ComfyUI starts, its console shows `To see the GUI go to: http://127.0.0.1:8188`. You enter this address in the next step.

## 3. Connect from KisaraUI

1. Enter the ComfyUI address in the field under "2. Enter the address and connect". The default address is `http://127.0.0.1:8188`. If you leave the field empty, KisaraUI connects to this address
2. Click "Connect"
3. If the browser asks for permission to access your local network, choose "Allow"

## Result

When the connection succeeds, the "Connect to ComfyUI" dialog closes, and cards for opening a workflow appear, such as "Open empty", "Open from file", and "Open from templates".

![An image generation tab after connecting. The center shows cards for "Open empty", "Open from file", "Open from templates", a tour, and the sample workflows](images/1-5-open-cards-light.jpg)

When you open the "Settings" tab in the right column, "ComfyUI backend" shows the address and "Connected".

## Troubleshooting

- **If you cannot connect**, the cause and what to check next appear below the address field. Follow those instructions
- **If the "Notice on connecting to an external ComfyUI" dialog appears**, you are about to connect to a ComfyUI outside your PC or home network. Runs will use the GPU of that ComfyUI, and paid hosting will charge you. If that is what you want, click "Agree and connect"
- **If you closed the "Connect to ComfyUI" dialog**, you can connect again from "ComfyUI backend" in the "Settings" tab of the right column

## Next steps

- [Generate your first image](1-6-first-image.md)
