from pathlib import Path

class file_search():
    fileTypes = ["*.txt","*.pdf"]
    filePaths = ["~/Downloads","~/Documents"]
    def __init__(self):
        self.files = []
        self.hashedFiles = []

        for fileType in self.fileTypes:
            for filePath in self.filePaths:
                self.files.append(list(Path(filePath).expanduser().rglob(fileType)))
        for file in self.files:
            for i in range(0,len(file)):
                self.hashedFiles.append(hash(file[i]))

if __name__ == "__main__":
    files:list
    search = file_search()
    print(search.files)
    a = search.hashedFiles
    search = file_search()
    print(search.files)
    b = search.hashedFiles
    print(a==b)
