// Keep the native wait argv visible in procfs while the fixture supplies the
// output and exit status. A shebang alone would expose the interpreter's argv.
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <limits.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv) {
    char path[PATH_MAX];
    const char suffix[] = ".fixture";
    ssize_t length = readlink("/proc/self/exe", path, sizeof path - sizeof suffix);
    if (length < 0 || (size_t)length == sizeof path - sizeof suffix) return 127;
    memcpy(path + length, suffix, sizeof suffix);

    if (argc < 3 || strcmp(argv[1], "run") || strcmp(argv[2], "wait")) {
        argv[0] = path;
        execv(path, argv);
        return 127;
    }
    pid_t child = fork();
    if (child < 0) return 127;
    if (child == 0) {
        argv[0] = path;
        execv(path, argv);
        _exit(127);
    }
    int status;
    while (waitpid(child, &status, 0) < 0) {
        if (errno != EINTR) return 127;
    }
    return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}
