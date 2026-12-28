# Cannot connect to ComfyUI

If you click "Connect" in the "Connect to ComfyUI" dialog but cannot connect, the cause and the steps to check, from top to bottom, appear below the address field. This page explains the cause and what to do for each message. For how to connect, see [Connect to ComfyUI](1-5-connect-comfyui.md).

## What to check first

1. Check that ComfyUI is running. Open the ComfyUI address (`http://127.0.0.1:8188` by default) directly in your browser. If the ComfyUI screen appears, it is running
2. Check that you have added `--enable-cors-header <address where you have KisaraUI open>` to the command that starts ComfyUI
3. If you changed the batch file or script that starts ComfyUI, close ComfyUI completely, then start it again

## "ComfyUI is responding, but it does not allow access from this page (CORS)."

ComfyUI is running but does not allow requests from the KisaraUI page. CORS is a mechanism by which a server's settings tell the browser whether to block requests from pages at a different address.

- Add `--enable-cors-header <address where you have KisaraUI open>` to the launch command, close ComfyUI completely, then start it again. The command to use is shown under "1. Start ComfyUI with access allowed" in the "Connect to ComfyUI" dialog

## "ComfyUI is not running, or it does not allow access from this page."

This message appears when KisaraUI could not tell whether ComfyUI is not running or does not allow requests.

- Follow the first steps on this page (running, launch option, restart) from top to bottom
- Check that the address and port are correct. The default port of ComfyUI is 8188

## "… is not responding" and "The server is not responding"

Requests do not reach the address shown.

- Check that ComfyUI is running
- Check that there is no mistake in the address and port

## "The browser is blocking access to the local network."

The browser needs your permission to send requests to a ComfyUI on your local network.

- Choose "Allow" in the permission prompt that appears at the address bar
- If no prompt appears, allow this site to access the local network from the icon at the left of the address bar
- If that does not solve the problem, open KisaraUI on the PC that runs ComfyUI

## "The browser does not allow an https page to connect to ComfyUI over http."

The browser is blocking requests from a page opened over `https` to an `http` address.

- Open KisaraUI again at an `http` address
- Alternatively, use a reverse proxy (a server placed in front of ComfyUI that relays requests) to serve ComfyUI over `https`

## "The server returned HTTP …."

The request reaches the server, but the server returns an error. What to check depends on the number.

| Number | What to check |
| --- | --- |
| 403 | Add `--enable-cors-header` to the launch command and restart. If you use a reverse proxy or authentication, allow access from the KisaraUI page in its settings |
| 404 | Check that the address points to ComfyUI itself. If you use a reverse proxy, include the path (e.g. `https://example.com/comfy`). If your ComfyUI is an old version, consider updating it |
| 500 or higher | Check that the ComfyUI console shows no errors. If you have just started ComfyUI, wait a moment, then connect again |
| Other | Check that you are not using a reverse proxy or authentication, and check the ComfyUI console |

## "The server was found, but it did not respond in time."

- Just after ComfyUI starts, loading models may delay its response. Wait a moment, then connect again
- Check in the ComfyUI console that no other heavy process is running
- Check that the port in the address does not point to another service

## "Connected, but something other than ComfyUI is responding."

- Check that the address points to ComfyUI itself. If you use a reverse proxy, include the path

## "ComfyUI rejected the run from this page (403)."

You are connected, but only the run is rejected. This message appears in the "Errors" tab of the right column.

- Restart ComfyUI with `--enable-cors-header <address where you have KisaraUI open>`

## The connection was lost partway

If the connection for receiving the progress of runs is lost, KisaraUI automatically tries to reconnect. The connection status appears under "ComfyUI backend" in the "Settings" tab of the right column.

| Message | State | What to do |
| --- | --- | --- |
| "No response, retry (4/10)" | KisaraUI is trying to reconnect. The first number is the number of attempts | Wait. Check that ComfyUI is running |
| "Timed out" or "Progress: disconnected (no response after 10 reconnect attempts)" | KisaraUI could not reconnect after 10 attempts and is now not connected | Check ComfyUI, click the connection status in the "Settings" tab, then click "Connect" |
| "Progress: disconnected (dropped 5 times while running. Press Connect to use it again)" | KisaraUI stopped reconnecting because the connection was lost repeatedly during runs | Click the connection status in the "Settings" tab, then click "Connect" |

When you are not connected, the "Run" button shows "Connect". Click it to open the "Connect to ComfyUI" dialog. For what happens to tasks that were running, see [Runs fail, do not finish, or show errors](6-3-run-errors.md).

## If this does not solve the problem

- If "The browser is offline." appears, check that your PC is connected to the network, then connect again
- If "Could not connect." appears, check the address and connect again, and check that the ComfyUI console shows no errors
- If none of the above solves the problem, you can export the logs and report it by following [Report a problem](6-5-report-bug.md)
